import { automaticReportCapacity } from './monitor.js';
import { Body, Controller, Get, Param, Post, Req, Res } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { digest, fail, parse, rows, write, type Sql } from '@papers/server';
import {
  automaticReportRequestSchema,
  automaticReportStatusSchema,
  type AutomaticReportRequest,
} from '@papers/schemas';
import { DocumentsV2 } from '../v2/documents.js';
import { IdentityV2 } from '../v2/identity.js';
import { requireLearningAccess } from '../dashboard/query.js';
import { CourseReports } from '../course-reports/service.js';
import { LearningReports } from './service.js';

async function receipt(db: Sql, actor: string, request: string, hash?: string) {
  const [r] = await rows<{
    request_hash: string;
    kind: string;
    state: string;
    document_id: string | null;
    error_code: string | null;
    visible_id: string | null;
  }>(
    db,
    `SELECT j.request_hash,j.kind,j.state,j.document_id,j.error_code,d.id visible_id
    FROM document_automatic_report j LEFT JOIN document d ON d.id=j.document_id AND d.deleted_at IS NULL
    WHERE j.actor_user_id=? AND j.request_id=?`,
    [actor, request],
  );
  if (!r) return null;
  if (hash && hash !== r.request_hash)
    fail(
      409,
      'IDEMPOTENCY_CONFLICT',
      '같은 요청 ID로 다른 보고서를 만들 수 없습니다.',
    );
  if (r.document_id && !r.visible_id)
    fail(409, 'REPORT_DELETED', '이미 삭제된 보고서입니다.');
  return automaticReportStatusSchema.parse({
    request_id: request,
    kind: r.kind,
    // DB 025 marks generation completion. Only document.status represents lead approval.
    status: r.state === 'confirmed' ? 'completed' : r.state,
    ...(r.error_code ? { error_code: r.error_code } : {}),
    ...(r.document_id ? { document_id: r.document_id } : {}),
  });
}

@Controller('v2/reports/jobs')
export class AutomaticReportsController {
  constructor(
    private readonly identity: IdentityV2,
    private readonly documents: DocumentsV2,
    private readonly courses: CourseReports,
    private readonly learning: LearningReports,
  ) {}

  @Get(':id') async status(@Req() req: Request, @Param('id') id: string) {
    const actor = await this.identity.session(req);
    requireLearningAccess(actor);
    const result = await receipt(
      this.documents.db,
      actor.id,
      parse(z.uuid(), id),
    );
    if (!result)
      fail(404, 'REPORT_NOT_FOUND', '보고서 요청을 찾을 수 없습니다.');
    return result;
  }

  @Post() async create(
    @Req() req: Request,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: Response,
  ) {
    const actor = await this.identity.session(req);
    requireLearningAccess(actor);
    const input = parse(automaticReportRequestSchema, body);
    const result = await this.admit(actor.id, input);
    res.status(
      result.status === 'queued' || result.status === 'running' ? 202 : 200,
    );
    return result;
  }

  private async admit(actor: string, input: AutomaticReportRequest) {
    const hash = digest(
      JSON.stringify([
        input.kind,
        input.period,
        input.kind === 'lms_course' ? input.track_id : (input.user_id ?? null),
      ]),
    );
    const db = await this.documents.db.getConnection();
    let locked = false;
    try {
      const previous = await receipt(db, actor, input.request_id, hash);
      if (previous) return previous;
      const [slot] = await rows<{ acquired: number }>(
        db,
        "SELECT GET_LOCK('document:automatic-report:admission',2) acquired",
      );
      if (slot.acquired !== 1)
        fail(503, 'REPORT_BUSY', '잠시 후 다시 시도해 주세요.');
      locked = true;
      await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await db.beginTransaction();
      try {
        const existing = await receipt(db, actor, input.request_id, hash);
        if (existing) {
          await db.commit();
          return existing;
        }
        // DEFAULT: cap each lane separately so Qwen cannot block learning reports.
        const [count] = await rows<{ n: number }>(
          db,
          `SELECT COUNT(*) n FROM document_automatic_report
          WHERE state IN ('queued','running') AND (kind='lms_course')=?`,
          [input.kind === 'lms_course'],
        );
        if (count.n >= automaticReportCapacity)
          fail(
            429,
            'REPORT_QUEUE_FULL',
            '보고서 요청이 많아요. 잠시 후 다시 시도해 주세요.',
          );
        const snapshot =
          input.kind === 'lms_course'
            ? (await this.courses.snapshot(db, input)).payload
            : JSON.stringify(await this.learning.snapshot(db, input));
        await write(
          db,
          'INSERT INTO document_automatic_report(id,actor_user_id,request_id,request_hash,kind,snapshot) VALUES(?,?,?,?,?,?)',
          [randomUUID(), actor, input.request_id, hash, input.kind, snapshot],
        );
        await db.commit();
        return automaticReportStatusSchema.parse({
          request_id: input.request_id,
          kind: input.kind,
          status: 'queued',
        });
      } catch (error) {
        await db.rollback();
        throw error;
      }
    } finally {
      try {
        if (locked)
          await db.query(
            "SELECT RELEASE_LOCK('document:automatic-report:admission')",
          );
      } catch {
        db.destroy();
      } finally {
        db.release();
      }
    }
  }
}
