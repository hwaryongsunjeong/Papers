import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { rows, write, digest, fail } from '@papers/server';
import {
  generateLearningReportResponseSchema,
  learningReportQuizSchema,
  type GenerateLearningReportRequest,
} from '@papers/schemas';
import { IdentityV2 } from '../v2/identity.js';
import { DocumentsV2 } from '../v2/documents.js';
import { LearningQueries, requireLearningAccess } from '../dashboard/query.js';
import { isoTime } from '../dashboard/period.js';
import { plainText } from '../content.js';
import { reportData, renderReport } from './render.js';

@Injectable()
export class LearningReports {
  constructor(
    private readonly identity: IdentityV2,
    private readonly documents: DocumentsV2,
    private readonly learning: LearningQueries,
  ) {}
  async generate(req: Request, input: GenerateLearningReportRequest) {
    const actor = await this.identity.session(req);
    requireLearningAccess(actor);
    const hash = digest(
      JSON.stringify([input.kind, input.period, input.user_id ?? null]),
    );
    const db = await this.documents.db.getConnection();
    try {
      await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await db.beginTransaction();
      try {
        const id = randomUUID();
        await write(
          db,
          'INSERT INTO document_report_request(actor_user_id,request_id,request_hash,document_id,kind) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE request_id=request_id',
          [actor.id, input.request_id, hash, id, input.kind],
        );
        const [claim] = await rows<{
          request_hash: string;
          document_id: string;
          kind: string;
        }>(
          db,
          'SELECT request_hash,document_id,kind FROM document_report_request WHERE actor_user_id=? AND request_id=? FOR UPDATE',
          [actor.id, input.request_id],
        );
        if (claim.request_hash !== hash)
          fail(
            409,
            'IDEMPOTENCY_CONFLICT',
            '같은 요청 ID로 다른 보고서를 만들 수 없습니다.',
          );
        if (claim.document_id !== id) {
          const [existing] = await rows<{ deleted_at: string | null }>(
            db,
            'SELECT deleted_at FROM document WHERE id=?',
            [claim.document_id],
          );
          if (!existing || existing.deleted_at)
            fail(
              409,
              'REPORT_DELETED',
              '이미 삭제된 보고서입니다. 새 요청 ID로 생성해 주세요.',
            );
        } else {
          const snapshot = await this.learning.readDashboard(db, {
            period: input.period,
            user_id: input.user_id,
          });
          const [ready] = await rows<{ report_ready: number }>(
            db,
            'SELECT report_ready FROM document_learning_period WHERE kind=?',
            [input.period],
          );
          if (!ready?.report_ready)
            fail(
              503,
              'REPORT_AGGREGATE_NOT_READY',
              '보고서 집계를 준비하고 있습니다.',
            );
          if (!snapshot.totals.logs)
            fail(
              409,
              'NO_LEARNING_DATA',
              '선택한 범위에 학습 기록이 없습니다.',
            );
          const quizzes = [];
          if (input.kind === 'lms_parent') {
            const [totals] = await rows<{
              quiz_attempts: number;
              score_sum: number;
              score_count: number;
            }>(
              db,
              'SELECT quiz_attempts,score_sum,score_count FROM document_learning_user_rollup WHERE period_kind=? AND user_id=?',
              [input.period, input.user_id],
            );
            // A serialized quiz always exceeds 60 bytes. Bound the read before
            // allocating the detail list, even if a rollup is incomplete.
            if (totals.quiz_attempts > 10000)
              fail(422, 'REPORT_TOO_LARGE', '보고서 범위를 줄여 주세요.');
            const details = await rows<{
              title: string;
              track_title: string;
              submitted_at: string;
              score: number | null;
            }>(
              db,
              'SELECT title,track_title,submitted_at,score FROM document_learning_quiz_rollup WHERE period_kind=? AND user_id=? ORDER BY submitted_at,log_id LIMIT ?',
              [input.period, input.user_id, totals.quiz_attempts + 1],
            );
            let sum = 0,
              count = 0;
            for (const q of details) {
              if (q.score !== null) {
                sum += q.score;
                count++;
              }
              quizzes.push(
                learningReportQuizSchema.parse({
                  ...q,
                  submitted_at: isoTime(q.submitted_at),
                }),
              );
            }
            if (
              details.length !== totals.quiz_attempts ||
              count !== totals.score_count ||
              sum !== totals.score_sum
            )
              fail(
                503,
                'REPORT_AGGREGATE_NOT_READY',
                '퀴즈 집계가 일치하지 않습니다.',
              );
          }
          const report = reportData(
            snapshot,
            input.kind,
            quizzes,
            new Date().toISOString(),
          );
          // Reject oversize reports explicitly; never silently truncate learners or attempts.
          if (Buffer.byteLength(JSON.stringify(report)) > 600000)
            fail(422, 'REPORT_TOO_LARGE', '보고서 범위를 줄여 주세요.');
          let rendered: ReturnType<typeof renderReport>;
          try {
            rendered = renderReport(report);
          } catch {
            fail(422, 'REPORT_TOO_LARGE', '보고서 범위를 줄여 주세요.');
          }
          await write(
            db,
            `INSERT INTO document(id,dept_key,kind,status,title,body_blocks,body_text,report_data,author_user_id,author_name,confirmer_user_id,confirmer_name,confirmed_at) VALUES(?,'service',?,'confirmed',?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3))`,
            [
              id,
              input.kind,
              rendered.title,
              JSON.stringify({
                version: 1,
                sections: [{ heading: '', blocks: rendered.body }],
              }),
              plainText(rendered.body),
              JSON.stringify(report),
              actor.id,
              actor.name,
              actor.id,
              actor.name,
            ],
          );
          await write(
            db,
            "INSERT INTO document_status_history(document_id,prev_status,new_status,actor_user_id,actor_name) VALUES(?,NULL,'confirmed',?,?)",
            [id, actor.id, actor.name],
          );
          await write(
            db,
            'INSERT INTO document_outbox(event_id,event_type,aggregate_id,payload) VALUES(?,?,?,?)',
            [
              randomUUID(),
              'document.document.changed',
              id,
              JSON.stringify({
                document_id: id,
                version: 1,
                change: 'created',
                department_key: 'service',
                kind: input.kind,
                status: 'confirmed',
                deleted: false,
              }),
            ],
          );
        }
        const result = generateLearningReportResponseSchema.parse({
          document_id: claim.document_id,
          kind: claim.kind,
          status: 'confirmed',
          version: 1,
        });
        await db.commit();
        return result;
      } catch (error) {
        await db.rollback();
        throw error;
      }
    } finally {
      db.release();
    }
  }
}
