import { randomUUID } from 'node:crypto';
import { labReportEventSchema } from '@papers/schemas';
import { database, rows, write, transaction, digest } from '@papers/server';
import { IdentityV2 } from '../v2/identity.js';
import { plainText } from '../content.js';
import { renderLabReport } from './render.js';
import { generateLabReportSummary } from './summary.js';
export type LabReceipt = {
  request_id: string;
  lab_run_id: string;
  scope: string;
  actor_user_id: string;
  status: string;
  document_id: string | null;
  event_id: string | null;
  attempt_count: number;
  last_error_code: string | null;
  lease_token: string | null;
  busy: number;
};
export type Delivery = 'done' | 'retry' | 'dead';
export class LabReportReceiver {
  constructor(
    private readonly db: ReturnType<typeof database>,
    private readonly identity: Pick<IdentityV2, 'people'>,
  ) {}
  async accept(raw: string): Promise<Delivery> {
    if (Buffer.byteLength(raw) > 256 * 1024)
      throw new Error('Invalid event size');
    const e = labReportEventSchema.parse(JSON.parse(raw)),
      p = e.payload;
    const token = randomUUID(),
      hash = digest(JSON.stringify(e));
    const claim = await transaction(this.db, async (c) => {
      await write(
        c,
        `INSERT INTO document_lab_report(request_id,lab_run_id,scope,actor_user_id,status) VALUES(?,?,?,?,'pending') ON DUPLICATE KEY UPDATE request_id=request_id`,
        [p.request_id, p.lab_run_id, p.scope, p.created_by.id],
      );
      const [r] = await rows<LabReceipt>(
        c,
        'SELECT *,lease_until>UTC_TIMESTAMP(3) AS busy FROM document_lab_report WHERE request_id=? FOR UPDATE',
        [p.request_id],
      );
      if (
        !r ||
        r.lab_run_id !== p.lab_run_id ||
        r.scope !== p.scope ||
        r.actor_user_id !== p.created_by.id
      )
        throw new Error('Request identity collision');
      const [inbox] = await rows<{
        request_id: string;
        payload_hash: string;
        attempt_count: number;
      }>(c, 'SELECT * FROM document_lab_report_inbox WHERE event_id=?', [
        e.event_id,
      ]);
      if (
        inbox &&
        (inbox.request_id !== p.request_id || inbox.payload_hash !== hash)
      )
        throw new Error('Event identity collision');
      if (['completed', 'cancelled'].includes(r.status)) return 'done';
      if (inbox && r.event_id !== e.event_id) return 'done'; // Superseded event must never rewind a newer retry.
      if (r.status === 'processing' && r.busy) return 'retry';
      if (inbox && (r.status === 'failed' || inbox.attempt_count >= 3)) {
        await write(
          c,
          "UPDATE document_lab_report SET status='failed',last_error_code=COALESCE(last_error_code,'PROCESSING_EXHAUSTED'),lease_token=NULL,lease_until=NULL WHERE request_id=?",
          [p.request_id],
        );
        return 'dead';
      }
      await write(
        c,
        'INSERT INTO document_lab_report_inbox(event_id,request_id,payload_hash,attempt_count) VALUES(?,?,?,1) ON DUPLICATE KEY UPDATE attempt_count=attempt_count+1',
        [e.event_id, p.request_id, hash],
      );
      await write(
        c,
        "UPDATE document_lab_report SET status='processing',event_id=?,attempt_count=attempt_count+1,last_error_code=NULL,lease_token=?,lease_until=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 60 SECOND) WHERE request_id=?",
        [e.event_id, token, p.request_id],
      );
      return 'claimed';
    });
    if (claim !== 'claimed') return claim;
    let code = 'REPORT_CREATION_FAILED';
    try {
      const [actor] = await this.identity.people([p.created_by.id]);
      if (
        !actor ||
        actor.id !== p.created_by.id ||
        !actor.is_active ||
        actor.department_key !== 'lab' ||
        !['STAFF', 'LEAD'].includes(actor.role)
      ) {
        code = 'REPORT_AUTHOR_FORBIDDEN';
        throw new Error(code);
      }
      const summary = await generateLabReportSummary(p);
      const blocks = renderLabReport(p, summary);
      return await transaction(this.db, async (c) => {
        const [r] = await rows<LabReceipt>(
          c,
          'SELECT * FROM document_lab_report WHERE request_id=? FOR UPDATE',
          [p.request_id],
        );
        if (r.status === 'cancelled' || r.status === 'completed') return 'done';
        if (r.lease_token !== token) return 'retry';
        const id = randomUUID();
        const title = `AI LAB ${p.scope === 'all' ? '모델 비교' : '모델 ' + ['A', 'B', 'C'][Number(p.scope)]} 보고서 · ${p.report_data.generated_at.slice(0, 10)}`;
        await write(
          c,
          `INSERT INTO document(id,dept_key,kind,status,title,body_blocks,body_text,report_data,author_user_id,author_name,confirmer_user_id,confirmer_name,confirmed_at) VALUES(?,'lab','lab_report','confirmed',?,?,?,?,?,?,?,?,UTC_TIMESTAMP(3))`,
          [
            id,
            title,
            JSON.stringify({ version: 1, sections: [{ heading: '', blocks }] }),
            plainText(blocks),
            JSON.stringify({
              kind: 'lab_report',
              version: 1,
              data: {
                ...p.report_data,
                request_id: p.request_id,
                lab_run_id: p.lab_run_id,
                scope: p.scope,
              },
            }),
            actor.id,
            actor.name,
            actor.id,
            actor.name,
          ],
        );
        await write(
          c,
          "INSERT INTO document_status_history(document_id,prev_status,new_status,actor_user_id,actor_name) VALUES(?,NULL,'confirmed',?,?)",
          [id, actor.id, actor.name],
        );
        await write(
          c,
          "INSERT INTO document_outbox(event_id,event_type,aggregate_id,payload) VALUES(?,'document.document.changed',?,?)",
          [
            randomUUID(),
            id,
            JSON.stringify({
              document_id: id,
              version: 1,
              change: 'created',
              department_key: 'lab',
              kind: 'lab_report',
              status: 'confirmed',
              deleted: false,
            }),
          ],
        );
        await write(
          c,
          "UPDATE document_lab_report SET status='completed',document_id=?,lease_token=NULL,lease_until=NULL,last_error_code=NULL WHERE request_id=?",
          [id, p.request_id],
        );
        return 'done';
      });
    } catch {
      const result = await transaction(this.db, async (c) => {
        const [r] = await rows<LabReceipt>(
          c,
          'SELECT * FROM document_lab_report WHERE request_id=? FOR UPDATE',
          [p.request_id],
        );
        if (r.status === 'cancelled' || r.status === 'completed') return 'done';
        if (r.lease_token !== token) return 'retry';
        const [i] = await rows<{ attempt_count: number }>(
          c,
          'SELECT attempt_count FROM document_lab_report_inbox WHERE event_id=?',
          [e.event_id],
        );
        const terminal =
          code === 'REPORT_AUTHOR_FORBIDDEN' || i.attempt_count >= 3;
        await write(
          c,
          'UPDATE document_lab_report SET status=?,last_error_code=?,lease_token=NULL,lease_until=NULL WHERE request_id=?',
          [terminal ? 'failed' : 'pending', code, p.request_id],
        );
        return terminal ? 'dead' : 'retry';
      });
      return result;
    }
  }
}
export async function receiveLabReport(
  receiver: Pick<LabReportReceiver, 'accept'>,
  body: string,
  deadLetter: () => Promise<void>,
  acknowledge: () => Promise<void>,
) {
  const result = await receiver.accept(body);
  if (result === 'dead') await deadLetter();
  if (result !== 'retry') await acknowledge();
  return result;
}
