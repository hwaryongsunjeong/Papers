import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import {
  rows,
  write,
  fail,
  digest,
  transaction,
  type Sql,
} from '@papers/server';
import {
  courseAnalyticsSchema,
  courseReportDataSchema,
  courseReportDraftSchema,
  courseReportJobSchema,
  type CourseReportDraftRequest,
  type CourseReportData,
} from '@papers/schemas';
import { DocumentsV2 } from '../v2/documents.js';
import { IdentityV2 } from '../v2/identity.js';
import { requireLearningAccess } from '../dashboard/query.js';
import { isoTime } from '../dashboard/period.js';
import { plainText } from '../content.js';
import {
  courseReportModel,
  COURSE_REPORT_PROMPT_VERSION,
} from './generator.js';
import { courseJobSnapshot } from './queue.js';
const json = (v: unknown) => (typeof v === 'string' ? JSON.parse(v) : v);
type Receipt = {
  id: string;
  actor_user_id: string;
  document_id: string | null;
  expired: number;
  expires_at: string;
};
type Draft = {
  title: string;
  report_data: unknown;
  body_blocks: unknown;
  generator_model: string | null;
  sentence_generated_at: string;
};
export async function cleanupCourseDrafts(db: DocumentsV2['db']) {
  // Lock receipt before deleting content, matching confirmation. Keep minimal receipts for 410/idempotency.
  const expired = await rows<{ id: string }>(
    db,
    'SELECT r.id FROM document_course_report_receipt r LEFT JOIN document_course_report_draft d ON d.id=r.id LEFT JOIN document_course_report_job j ON j.id=r.id WHERE r.expires_at<=UTC_TIMESTAMP(3) AND r.document_id IS NULL AND (d.id IS NOT NULL OR j.id IS NOT NULL) ORDER BY r.expires_at LIMIT 100',
  );
  for (const item of expired)
    await transaction(db, async (conn) => {
      const [r] = await rows<Receipt>(
        conn,
        'SELECT *,expires_at<=UTC_TIMESTAMP(3) AS expired FROM document_course_report_receipt WHERE id=? FOR UPDATE',
        [item.id],
      );
      if (r?.expired && !r.document_id) {
        await write(conn, 'DELETE FROM document_course_report_job WHERE id=?', [
          r.id,
        ]);
        await write(
          conn,
          'DELETE FROM document_course_report_draft WHERE id=?',
          [r.id],
        );
        await write(
          conn,
          'UPDATE document_course_report_receipt SET reuse_key=NULL WHERE id=?',
          [r.id],
        );
      }
    });
  return expired.length;
}
@Injectable()
export class CourseReports {
  constructor(
    private readonly identity: IdentityV2,
    private readonly documents: DocumentsV2,
  ) {}
  private async actor(req: Request) {
    const actor = await this.identity.session(req);
    requireLearningAccess(actor);
    return actor;
  }
  private async draft(db: Sql, id: string) {
    const [d] = await rows<Draft & { id: string; expires_at: string }>(
      db,
      'SELECT d.*,r.expires_at FROM document_course_report_draft d JOIN document_course_report_receipt r ON r.id=d.id WHERE d.id=?',
      [id],
    );
    if (!d)
      fail(410, 'DRAFT_EXPIRED', '초안이 만료되었습니다. 다시 열어 주세요.');
    return courseReportDraftSchema.parse({
      draft_id: d.id,
      title: d.title,
      report_data: json(d.report_data),
      generator_model: d.generator_model,
      sentence_generated_at: isoTime(d.sentence_generated_at),
      expires_at: isoTime(d.expires_at),
    });
  }
  private async result(db: Sql, receipt: Receipt) {
    const job_id = receipt.id;
    if (receipt.document_id) {
      const [document] = await rows<{ id: string }>(
        db,
        'SELECT id FROM document WHERE id=? AND deleted_at IS NULL',
        [receipt.document_id],
      );
      if (!document) fail(409, 'REPORT_DELETED', '이미 삭제된 보고서입니다.');
      return courseReportJobSchema.parse({
        status: 'confirmed',
        job_id,
        document_id: receipt.document_id,
      });
    }
    if (receipt.expired)
      fail(410, 'DRAFT_EXPIRED', '초안이 만료되었습니다. 다시 열어 주세요.');
    const [job] = await rows<{ state: string; error_code: string | null }>(
      db,
      'SELECT state,error_code FROM document_course_report_job WHERE id=?',
      [job_id],
    );
    if (job)
      return courseReportJobSchema.parse({
        status: job.state,
        job_id,
        ...(job.error_code ? { error_code: job.error_code } : {}),
      });
    return courseReportJobSchema.parse({
      status: 'ready',
      job_id,
      draft: await this.draft(db, job_id),
    });
  }
  async status(req: Request, id: string) {
    const actor = await this.actor(req);
    return transaction(this.documents.db, async (db) => {
      const [r] = await rows<Receipt>(
        db,
        'SELECT *,expires_at<=UTC_TIMESTAMP(3) AS expired FROM document_course_report_receipt WHERE id=? AND actor_user_id=? FOR SHARE',
        [id, actor.id],
      );
      if (!r) fail(404, 'DRAFT_NOT_FOUND', '초안을 찾을 수 없습니다.');
      return this.result(db, r);
    });
  }
  async snapshot(db: Sql, input: CourseReportDraftRequest) {
    const [period] = await rows<{ generation: string }>(
      db,
      'SELECT generation FROM document_course_analytics_period WHERE kind=?',
      [input.period],
    );
    if (!period)
      fail(
        input.period === 'term' ? 400 : 503,
        input.period === 'term'
          ? 'TERM_NOT_AVAILABLE'
          : 'COURSE_AGGREGATE_NOT_READY',
        '강좌 분석 집계가 준비되지 않았습니다.',
      );
    const [row] = await rows<{ payload: unknown }>(
      db,
      'SELECT payload FROM document_course_analytics WHERE period_kind=? AND track_id=?',
      [input.period, input.track_id],
    );
    if (!row) fail(404, 'TRACK_NOT_FOUND', '집계된 강좌를 찾을 수 없습니다.');
    const analytics = courseAnalyticsSchema.parse(json(row.payload));
    if (analytics.generation !== period.generation)
      fail(503, 'COURSE_AGGREGATE_NOT_READY', '집계 세대를 확인해 주세요.');
    const improvements = await rows<{
      id: string;
      content_id: string | null;
      action: string;
      action_date: string;
      status: string;
    }>(
      db,
      'SELECT id,content_id,action,action_date,status FROM course_improvement WHERE track_id=? AND deleted_at IS NULL AND action_date>=? AND action_date<? ORDER BY action_date,id LIMIT 1001',
      [
        input.track_id,
        new Date(Date.parse(analytics.period.from) + 9 * 3600000)
          .toISOString()
          .slice(0, 10),
        new Date(Date.parse(analytics.period.to) + 9 * 3600000)
          .toISOString()
          .slice(0, 10),
      ],
    );
    const snapshot = courseJobSnapshot.safeParse({ analytics, improvements });
    if (!snapshot.success)
      fail(422, 'REPORT_TOO_LARGE', '개선 기록 범위를 줄여 주세요.');
    const payload = JSON.stringify(snapshot.data);
    if (Buffer.byteLength(payload) > 600000)
      fail(422, 'REPORT_TOO_LARGE', '보고서 범위를 줄여 주세요.');
    return { analytics, payload };
  }
  async open(req: Request, input: CourseReportDraftRequest) {
    const actor = await this.actor(req),
      db = await this.documents.db.getConnection();
    let lockName: string | undefined;
    try {
      // Freeze analytics and improvements together before queue admission.
      await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await db.beginTransaction();
      let captured;
      try {
        captured = await this.snapshot(db, input);
        await db.commit();
      } catch (error) {
        await db.rollback();
        throw error;
      }
      const { analytics, payload } = captured;
      const key = digest(
        JSON.stringify([
          actor.id,
          input.track_id,
          input.period,
          analytics.generation,
          analytics.refreshed_at,
          courseReportModel(),
          COURSE_REPORT_PROMPT_VERSION,
          Boolean(
            process.env.DOCUMENT_REPORT_GENERATOR_URL &&
            process.env.DOCUMENT_REPORT_GENERATOR_TOKEN,
          ),
        ]),
      );
      // Serialize only admission and reuse, never the model call.
      const name = 'document:course-report:admission';
      const [locked] = await rows<{ acquired: number }>(
        db,
        'SELECT GET_LOCK(?,2) AS acquired',
        [name],
      );
      if (locked.acquired !== 1)
        fail(503, 'DRAFT_BUSY', '잠시 후 다시 시도해 주세요.');
      lockName = name;
      await db.beginTransaction();
      try {
        const [prior] = await rows<Receipt>(
          db,
          'SELECT *,expires_at<=UTC_TIMESTAMP(3) AS expired FROM document_course_report_receipt WHERE reuse_key=? FOR UPDATE',
          [key],
        );
        if (prior && !prior.expired && !prior.document_id) {
          const result = await this.result(db, prior);
          await db.commit();
          return result.status === 'ready'
            ? { status: 200, draft: result.draft }
            : { status: 202, draft: result };
        }
        // DEFAULT: one running job plus at most eleven other active jobs.
        const [count] = await rows<{ n: number }>(
          db,
          "SELECT COUNT(*) n FROM document_course_report_job j JOIN document_course_report_receipt r ON r.id=j.id WHERE j.state IN ('queued','running') AND r.expires_at>UTC_TIMESTAMP(3)",
        );
        if (count.n >= 12)
          fail(
            429,
            'REPORT_QUEUE_FULL',
            '보고서 생성 요청이 많아요. 잠시 후 다시 시도해 주세요.',
          );
        if (prior)
          await write(
            db,
            'UPDATE document_course_report_receipt SET reuse_key=NULL WHERE id=?',
            [prior.id],
          );
        const id = randomUUID();
        await write(
          db,
          'INSERT INTO document_course_report_receipt(id,actor_user_id,reuse_key,expires_at) VALUES(?,?,?,DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 24 HOUR))',
          [id, actor.id, key],
        );
        await write(
          db,
          'INSERT INTO document_course_report_job(id,snapshot) VALUES(?,?)',
          [id, payload],
        );
        await db.commit();
        return {
          status: 202,
          draft: courseReportJobSchema.parse({ job_id: id, status: 'queued' }),
        };
      } catch (error) {
        await db.rollback();
        throw error;
      }
    } finally {
      try {
        if (lockName) await db.query('SELECT RELEASE_LOCK(?)', [lockName]);
      } catch {
        db.destroy();
      } finally {
        db.release();
      }
    }
  }
  async confirm(req: Request, id: string) {
    const actor = await this.actor(req);
    const result = await transaction(this.documents.db, async (db) => {
      const [receipt] = await rows<Receipt>(
        db,
        'SELECT *,expires_at<=UTC_TIMESTAMP(3) AS expired FROM document_course_report_receipt WHERE id=? FOR UPDATE',
        [id],
      );
      if (!receipt || receipt.actor_user_id !== actor.id)
        fail(404, 'DRAFT_NOT_FOUND', '초안을 찾을 수 없습니다.');
      if (receipt.document_id) {
        const [doc] = await rows<{ deleted_at: string | null }>(
          db,
          'SELECT deleted_at FROM document WHERE id=?',
          [receipt.document_id],
        );
        if (!doc || doc.deleted_at)
          fail(409, 'REPORT_DELETED', '이미 삭제된 보고서입니다.');
        return { id: receipt.document_id, status: 200 };
      }
      if (receipt.expired)
        fail(410, 'DRAFT_EXPIRED', '초안이 만료되었습니다. 다시 열어 주세요.');
      const [draft] = await rows<Draft>(
        db,
        'SELECT * FROM document_course_report_draft WHERE id=?',
        [id],
      );
      if (!draft) {
        const [job] = await rows<{ state: string }>(
          db,
          'SELECT state FROM document_course_report_job WHERE id=?',
          [id],
        );
        if (job)
          fail(
            409,
            'DRAFT_NOT_READY',
            '생성이 완료된 초안만 확정할 수 있습니다.',
          );
        fail(410, 'DRAFT_EXPIRED', '초안이 만료되었습니다.');
      }
      const report: CourseReportData = courseReportDataSchema.parse(
        json(draft.report_data),
      );
      const body = json(draft.body_blocks),
        docId = randomUUID();
      await write(
        db,
        "INSERT INTO document(id,dept_key,kind,status,title,body_blocks,body_text,report_data,author_user_id,author_name,confirmer_user_id,confirmer_name,confirmed_at,source_course_draft_id) VALUES(?,'service','lms_course','confirmed',?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3),?)",
        [
          docId,
          draft.title,
          JSON.stringify(body),
          plainText(
            body.sections.flatMap((s: { blocks: unknown[] }) => s.blocks),
          ),
          JSON.stringify(report),
          actor.id,
          actor.name,
          actor.id,
          actor.name,
          id,
        ],
      );
      await write(
        db,
        "INSERT INTO document_status_history(document_id,prev_status,new_status,actor_user_id,actor_name) VALUES(?,NULL,'confirmed',?,?)",
        [docId, actor.id, actor.name],
      );
      await write(
        db,
        'INSERT INTO document_outbox(event_id,event_type,aggregate_id,payload) VALUES(?,?,?,?)',
        [
          randomUUID(),
          'document.document.changed',
          docId,
          JSON.stringify({
            document_id: docId,
            version: 1,
            change: 'created',
            department_key: 'service',
            kind: 'lms_course',
            status: 'confirmed',
            deleted: false,
          }),
        ],
      );
      await write(
        db,
        'UPDATE document_course_report_receipt SET document_id=?,reuse_key=NULL WHERE id=?',
        [docId, id],
      );
      await write(db, 'DELETE FROM document_course_report_draft WHERE id=?', [
        id,
      ]);
      return { id: docId, status: 201 };
    });
    return {
      status: result.status,
      document: await this.documents.get(req, result.id),
    };
  }
}
