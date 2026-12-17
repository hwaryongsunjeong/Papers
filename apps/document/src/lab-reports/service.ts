import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import {
  database,
  rows,
  write,
  transaction,
  fail,
  type Sql,
} from '@papers/server';
import {
  labReportScopeSchema,
  labReportStatusSchema,
  labReportStatusesSchema,
} from '@papers/schemas';
import { IdentityV2 } from '../v2/identity.js';
import type { LabReceipt } from './receiver.js';
const currentRun = z.object({
  run_id: z.uuid(),
  created_by: z.object({ id: z.uuid() }),
});
const reportList = z.object({
  items: z
    .array(z.object({ request_id: z.uuid(), scope: labReportScopeSchema }))
    .max(4),
});
@Injectable()
export class LabReports implements OnModuleDestroy {
  readonly db = database('document');
  constructor(private readonly identity: IdentityV2) {}
  onModuleDestroy() {
    return this.db.end();
  }
  private async actor(req: Request) {
    const a = await this.identity.session(req);
    if (
      !a.is_active ||
      a.department_key !== 'lab' ||
      !['STAFF', 'LEAD'].includes(a.role)
    )
      fail(403, 'FORBIDDEN', 'LAB팀 구성원만 사용할 수 있습니다.');
    return a;
  }
  private async receipt(id: string, db: Sql = this.db, lock = false) {
    return (
      await rows<LabReceipt>(
        db,
        'SELECT * FROM document_lab_report WHERE request_id=?' +
          (lock ? ' FOR UPDATE' : ''),
        [id],
      )
    )[0];
  }
  private view(id: string, r?: LabReceipt) {
    return labReportStatusSchema.parse({
      request_id: id,
      status: r?.status ?? 'pending',
      document_id: r?.document_id ?? null,
      attempt_count: r?.attempt_count ?? 0,
      last_error_code: r?.status === 'failed' ? r.last_error_code : null,
    });
  }
  private owner(r: LabReceipt, userId: string) {
    if (r.actor_user_id !== userId)
      fail(404, 'REPORT_NOT_FOUND', '보고서 요청을 찾을 수 없습니다.');
  }
  private async source(req: Request, id: string, userId: string) {
    const base = process.env.DOCUMENT_AILAB_URL;
    if (!base)
      fail(
        503,
        'AILAB_UNAVAILABLE',
        '보고서 요청 확인 서비스가 준비되지 않았습니다.',
      );
    const get = async (path: string) => {
      let response;
      try {
        response = await fetch(base + path, {
          headers: { cookie: req.headers.cookie ?? '' },
          signal: AbortSignal.timeout(5000),
          redirect: 'error',
          cache: 'no-store',
        });
      } catch {
        fail(503, 'AILAB_UNAVAILABLE', '보고서 요청을 확인할 수 없습니다.');
      }
      if (response.status === 404)
        fail(404, 'REPORT_NOT_FOUND', '보고서 요청을 찾을 수 없습니다.');
      if (!response.ok)
        fail(503, 'AILAB_UNAVAILABLE', '보고서 요청을 확인할 수 없습니다.');
      return response.json();
    };
    let run, list;
    try {
      run = currentRun.parse(await get('/v1/runs/current'));
      if (run.created_by.id !== userId)
        fail(404, 'REPORT_NOT_FOUND', '보고서 요청을 찾을 수 없습니다.');
      list = reportList.parse(await get(`/v1/runs/${run.run_id}/reports`));
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError)
        fail(503, 'AILAB_UNAVAILABLE', '보고서 요청을 확인할 수 없습니다.');
      throw error;
    }
    const report = list.items.find((r) => r.request_id === id);
    if (!report)
      fail(404, 'REPORT_NOT_FOUND', '보고서 요청을 찾을 수 없습니다.');
    return { run_id: run.run_id, scope: report.scope };
  }
  async status(req: Request, id: string) {
    const actor = await this.actor(req),
      r = await this.receipt(id);
    if (r) this.owner(r, actor.id);
    else await this.source(req, id, actor.id);
    return this.view(id, r);
  }
  async cancel(req: Request, id: string) {
    const actor = await this.actor(req),
      existing = await this.receipt(id);
    if (existing) this.owner(existing, actor.id);
    const source = existing
      ? { run_id: existing.lab_run_id, scope: existing.scope }
      : await this.source(req, id, actor.id);
    return transaction(this.db, async (c) => {
      await write(
        c,
        "INSERT INTO document_lab_report(request_id,lab_run_id,scope,actor_user_id,status) VALUES(?,?,?,?,'cancelled') ON DUPLICATE KEY UPDATE request_id=request_id",
        [id, source.run_id, source.scope, actor.id],
      );
      const r = await this.receipt(id, c, true);
      if (!r) fail(409, 'REPORT_CONFLICT', '보고서 요청이 변경되었습니다.');
      this.owner(r, actor.id);
      if (r.status === 'completed')
        fail(
          409,
          'REPORT_ALREADY_CREATED',
          '이미 생성된 보고서는 취소할 수 없습니다.',
        );
      await write(
        c,
        "UPDATE document_lab_report SET status='cancelled',lease_token=NULL,lease_until=NULL,last_error_code=NULL WHERE request_id=?",
        [id],
      );
      return this.view(id, {
        ...r,
        status: 'cancelled',
        last_error_code: null,
      });
    });
  }
  async statuses(ids: string[]) {
    const records = await rows<LabReceipt>(
      this.db,
      `SELECT * FROM document_lab_report WHERE request_id IN (${ids.map(() => '?').join(',')})`,
      ids,
    );
    const items = ids.map((request_id) => ({
      request_id,
      status:
        records.find((r) => r.request_id === request_id)?.status ?? 'pending',
    }));
    return labReportStatusesSchema.parse({
      items,
      statuses: Object.fromEntries(items.map((i) => [i.request_id, i.status])),
    });
  }
}
