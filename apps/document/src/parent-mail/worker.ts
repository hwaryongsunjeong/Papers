import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  rows,
  write,
  transaction,
  type Sql,
  type database,
} from '@papers/server';
import {
  parentMailEventSchema,
  learningReportDataSchema,
  type ParentMailFailure,
} from '@papers/schemas';
import { IdentityV2 } from '../v2/identity.js';
import { renderExport } from '../exports/render.js';
import { renderReport } from '../reports/render.js';
import { CurrentConsent } from './consent.js';
import { MailFailure, type MailJob, type MailSender } from './runtime.js';
import { recordDelivery, summarize } from './delivery.js';
import { MAX_MAIL_PDF_BYTES } from './ses.js';

type Pool = ReturnType<typeof database>;
type Source = {
  id: string;
  dept_key: string;
  kind: string;
  status: string;
  version: number;
  deleted_at: string | null;
};
export type MailWorkerResult =
  | 'sent'
  | 'duplicate'
  | 'obsolete'
  | 'observed'
  | 'deferred'
  | 'busy'
  | 'blocked'
  | 'failed'
  | 'retry'
  | 'lease_lost';
const snapshotSchema = z.strictObject({
  version: z.literal(1),
  document_id: z.uuid(),
  source_version: z.number().int().positive(),
  title: z.string().max(120),
  report_data: learningReportDataSchema,
});
export async function renderParentAttachment(
  snapshot: unknown,
  job: Pick<MailJob, 'document_id' | 'source_version' | 'learner_user_id'>,
) {
  let value;
  try {
    value = snapshotSchema.parse(
      typeof snapshot === 'string' ? JSON.parse(snapshot) : snapshot,
    );
    if (
      value.document_id !== job.document_id ||
      value.source_version !== job.source_version ||
      value.report_data.kind !== 'lms_parent' ||
      value.report_data.data.learner.user_id !== job.learner_user_id
    )
      throw Error('Invalid mail snapshot');
  } catch {
    throw new MailFailure('RENDER_FAILED', 'failed');
  }
  const rendered = renderReport(value.report_data);
  let pdf: Buffer;
  try {
    pdf = await renderExport(
      {
        version: 1,
        document_id: job.document_id,
        source_version: job.source_version,
        kind: 'lms_parent',
        title: value.title,
        body: {
          version: 1,
          sections: [{ heading: '', blocks: rendered.body }],
        },
        report_data: value.report_data,
      },
      'pdf',
    );
  } catch {
    throw new MailFailure('RENDER_FAILED');
  }
  if (pdf.length > MAX_MAIL_PDF_BYTES)
    throw new MailFailure('RENDER_FAILED', 'failed');
  return { title: value.title, period: value.report_data.data.period, pdf };
}
export class ParentMailWorker {
  constructor(
    private readonly db: Pool,
    private readonly identity: Pick<IdentityV2, 'people'>,
    private readonly consent: Pick<CurrentConsent, 'read'>,
    private readonly sender: MailSender,
    private readonly render = renderParentAttachment,
  ) {}
  private async lock(db: Sql, documentId: string, id: string) {
    const [doc] = await rows<Source>(
      db,
      'SELECT id,dept_key,kind,status,version,deleted_at FROM document WHERE id=? FOR UPDATE',
      [documentId],
    );
    const [job] = await rows<MailJob>(
      db,
      'SELECT *,leased_until>UTC_TIMESTAMP(3) AS busy,available_at<=UTC_TIMESTAMP(3) AND (scheduled_at IS NULL OR scheduled_at<=UTC_TIMESTAMP(3)) AS due FROM document_parent_mail WHERE id=? FOR UPDATE',
      [id],
    );
    if (!job) throw Error('Missing mail job');
    return { doc, job };
  }
  private source(doc: Source | undefined, job: MailJob) {
    if (
      !doc ||
      doc.deleted_at ||
      doc.dept_key !== 'service' ||
      doc.kind !== 'lms_parent' ||
      doc.status !== 'confirmed' ||
      doc.version !== job.source_version
    )
      throw new MailFailure('SOURCE_UNAVAILABLE', 'blocked');
  }
  private async actor(job: MailJob) {
    let people;
    try {
      people = await this.identity.people([job.requested_by]);
    } catch {
      throw new MailFailure('SOURCE_UNAVAILABLE');
    }
    const actor = people.find((p) => p.id === job.requested_by);
    if (
      !actor?.is_active ||
      actor.department_key !== 'service' ||
      !['STAFF', 'LEAD'].includes(actor.role)
    )
      throw new MailFailure('SOURCE_UNAVAILABLE', 'blocked');
  }
  private async history(
    db: Sql,
    job: MailJob,
    action: string,
    status: string,
    error: ParentMailFailure | null = null,
  ) {
    await write(
      db,
      'INSERT INTO document_parent_mail_history(mail_id,version,action,status,error_code) VALUES(?,?,?,?,?)',
      [job.id, job.version + 1, action, status, error],
    );
  }
  private async terminal(
    db: Sql,
    job: MailJob,
    status: 'failed' | 'blocked',
    code: ParentMailFailure,
  ) {
    await write(
      db,
      'UPDATE document_parent_mail SET status=?,error_code=?,last_error_code=?,version=version+1,lease_token=NULL,leased_until=NULL WHERE id=?',
      [status, code, code, job.id],
    );
    await this.history(db, job, status, status, code);
    return status;
  }
  async accept(body: string): Promise<MailWorkerResult> {
    let raw = JSON.parse(body);
    if (raw?.Type === 'Notification' && typeof raw.Message === 'string')
      raw = JSON.parse(raw.Message);
    if (raw && typeof raw === 'object' && 'eventType' in raw && 'mail' in raw) {
      await recordDelivery(this.db, raw);
      return 'observed';
    }
    const event = parentMailEventSchema.parse(raw);
    const lease = randomUUID();
    const claimed = await transaction(this.db, async (db) => {
      const { job } = await this.lock(
        db,
        event.payload.document_id,
        event.payload.mail_id,
      );
      if (
        job.document_id !== event.payload.document_id ||
        ('source_version' in event.payload &&
          job.source_version !== event.payload.source_version)
      )
        throw Error('Mail event mismatch');
      if (event.type !== 'document.parent_mail.dispatch')
        return { result: 'observed' as const };
      if (event.payload.dispatch_version !== job.dispatch_version)
        return { result: 'obsolete' as const };
      if (job.status === 'failed') return { result: 'failed' as const };
      if (job.status === 'blocked') return { result: 'blocked' as const };
      if (['sent', 'cancelled'].includes(job.status))
        return { result: 'duplicate' as const };
      if (!job.due) return { result: 'deferred' as const };
      if (job.busy) return { result: 'busy' as const };
      // A previous process might have sent the email before crashing: never send it again.
      if (job.send_started_at)
        return {
          result: await this.terminal(db, job, 'failed', 'DELIVERY_UNKNOWN'),
        };
      if (job.attempts >= 3)
        return {
          result: await this.terminal(
            db,
            job,
            'failed',
            job.last_error_code ?? 'SEND_FAILED',
          ),
        };
      await write(
        db,
        "UPDATE document_parent_mail SET status='processing',version=version+1,attempts=attempts+1,error_code=NULL,lease_token=?,leased_until=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 180 SECOND) WHERE id=?",
        [lease, job.id],
      );
      await this.history(db, job, 'processing', 'processing');
      return {
        job: { ...job, version: job.version + 1, attempts: job.attempts + 1 },
      };
    });
    if (claimed.result) return claimed.result;
    const job = claimed.job;
    let handedToSender = false;
    try {
      await this.actor(job);
      const [doc] = await rows<Source>(
        this.db,
        'SELECT id,dept_key,kind,status,version,deleted_at FROM document WHERE id=?',
        [job.document_id],
      );
      this.source(doc, job);
      const attachment = await this.render(job.snapshot, job);
      await this.actor(job);
      const authorized = await transaction(this.db, async (db) => {
        const fresh = await this.lock(db, job.document_id, job.id);
        if (
          fresh.job.status !== 'processing' ||
          fresh.job.lease_token !== lease ||
          !fresh.job.busy ||
          fresh.job.send_started_at
        )
          return false;
        this.source(fresh.doc, fresh.job);
        // Last remote call before the durable send barrier; no cached consent or alternate recipient.
        const current = await this.consent.read(job.learner_user_id);
        if (current.version < job.consent_version)
          throw new MailFailure('CONSENT_UNAVAILABLE');
        if (!current.granted)
          throw new MailFailure('CONSENT_DENIED', 'blocked');
        if (current.guardian_email !== job.recipient_email)
          throw new MailFailure('RECIPIENT_CHANGED', 'blocked');
        const result = await write(
          db,
          'UPDATE document_parent_mail SET send_started_at=UTC_TIMESTAMP(3),last_consent_version=?,last_consent_checked_at=UTC_TIMESTAMP(3) WHERE id=? AND lease_token=? AND leased_until>UTC_TIMESTAMP(3) AND send_started_at IS NULL',
          [current.version, job.id, lease],
        );
        return result.affectedRows === 1;
      });
      if (!authorized) return 'lease_lost';
      handedToSender = true;
      const messageId = await this.sender.send({
        mail_id: job.id,
        document_id: job.document_id,
        recipient: job.recipient_email,
        ...attachment,
      });
      return await transaction(this.db, async (db) => {
        const { job: current } = await this.lock(db, job.document_id, job.id);
        if (current.status === 'sent') return 'duplicate' as const;
        if (current.status !== 'processing' || current.lease_token !== lease)
          return 'lease_lost' as const;
        await write(
          db,
          "UPDATE document_parent_mail SET status='sent',sent_at=UTC_TIMESTAMP(3),provider_message_id=?,error_code=NULL,last_error_code=NULL,version=version+1,lease_token=NULL,leased_until=NULL WHERE id=?",
          [messageId, job.id],
        );
        await summarize(db, job.id, messageId);
        await this.history(db, current, 'sent', 'sent');
        return 'sent' as const;
      });
    } catch (error) {
      return transaction(this.db, async (db) => {
        const { job: current } = await this.lock(db, job.document_id, job.id);
        if (current.status === 'failed') return 'failed' as const;
        if (current.status === 'blocked') return 'blocked' as const;
        if (['sent', 'cancelled'].includes(current.status))
          return 'duplicate' as const;
        if (current.lease_token !== lease) return 'lease_lost' as const;
        // Even a lost DB commit response at the send barrier is treated conservatively.
        const explicitRejection =
          handedToSender &&
          error instanceof MailFailure &&
          error.outcome !== 'unknown';
        if (current.send_started_at && !explicitRejection)
          return this.terminal(db, current, 'failed', 'DELIVERY_UNKNOWN');
        const failure =
          error instanceof MailFailure ? error : new MailFailure('SEND_FAILED');
        if (failure.outcome === 'blocked')
          return this.terminal(db, current, 'blocked', failure.code);
        if (
          failure.outcome === 'failed' ||
          failure.outcome === 'unknown' ||
          current.attempts >= 3
        )
          return this.terminal(db, current, 'failed', failure.code);
        // DEFAULT: 30s then 60s safe pre-send/provider-rejection retries. Scheduler creates a new generation.
        const seconds = 30 * 2 ** (current.attempts - 1);
        await write(
          db,
          `UPDATE document_parent_mail SET status='queued',version=version+1,error_code=NULL,last_error_code=?,send_started_at=NULL,lease_token=NULL,leased_until=NULL,available_at=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL ${seconds} SECOND),dispatch_after=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL ${seconds} SECOND) WHERE id=?`,
          [failure.code, job.id],
        );
        await this.history(
          db,
          current,
          'retry_scheduled',
          'queued',
          failure.code,
        );
        return 'retry' as const;
      });
    }
  }
}
export async function receiveParentMail(
  worker: Pick<ParentMailWorker, 'accept'>,
  body: string,
  ack: () => Promise<void>,
  deadLetter: (body: string) => Promise<void>,
) {
  const result = await worker.accept(body);
  if (result === 'failed') await deadLetter(body);
  if (!['busy', 'retry', 'lease_lost'].includes(result)) await ack();
  return result;
}
