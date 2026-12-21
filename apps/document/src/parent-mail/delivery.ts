import { createHash } from 'node:crypto';
import {
  rows,
  transaction,
  write,
  type database,
  type Sql,
} from '@papers/server';
import {
  parentMailDeliveryEventSchema,
  type ParentMailDeliveryEvent,
  type ParentMailDelivery,
} from '@papers/schemas';
import { isoTime } from '../dashboard/period.js';

type Pool = ReturnType<typeof database>;
const statuses = {
  send: null,
  delivery: 'delivered',
  delay: 'delayed',
  bounce: 'bounced',
  reject: 'rejected',
  complaint: 'complained',
} as const;
const rank = {
  delayed: 1,
  delivered: 2,
  bounced: 3,
  rejected: 3,
  complained: 4,
};
type Evidence = {
  provider_message_id: string;
  event_type: keyof typeof statuses;
  occurred_at: string;
  detail: string | null;
};
type Job = {
  id: string;
  status: string;
  version: number;
  error_code: string | null;
  provider_message_id: string | null;
  send_started_at: string | null;
};

function fields(
  e: ParentMailDeliveryEvent,
): [keyof typeof statuses, string, string?, string?] {
  switch (e.eventType) {
    case 'Send':
      return ['send', e.mail.timestamp];
    case 'Reject':
      return ['reject', e.mail.timestamp];
    case 'Delivery':
      return ['delivery', e.delivery.timestamp];
    case 'DeliveryDelay':
      return ['delay', e.deliveryDelay.timestamp, e.deliveryDelay.delayType];
    case 'Complaint':
      return [
        'complaint',
        e.complaint.timestamp,
        e.complaint.complaintFeedbackType,
        e.complaint.feedbackId,
      ];
    case 'Bounce':
      return [
        'bounce',
        e.bounce.timestamp,
        [e.bounce.bounceType, e.bounce.bounceSubType]
          .filter(Boolean)
          .join('/')
          .slice(0, 40),
        e.bounce.feedbackId,
      ];
  }
}
export function normalizeDelivery(value: unknown) {
  const e = parentMailDeliveryEventSchema.parse(value);
  const id = e.mail.tags['papers-mail-id'][0].toLowerCase();
  const provider = e.mail.messageId;
  const [kind, time, detail, feedback] = fields(e);
  const key = createHash('sha256')
    .update([id, provider, kind, time, feedback ?? ''].join('|'))
    .digest('hex');
  return {
    id,
    provider,
    kind,
    time,
    detail: detail ?? null,
    key,
    accepted: e.mail.timestamp ?? time,
  };
}
const sqlTime = (iso: string) => iso.slice(0, 23).replace('T', ' ');
export function mergeDelivery(
  current: ParentMailDelivery | null,
  next: ParentMailDelivery,
) {
  if (
    !current ||
    rank[next.status] > rank[current.status] ||
    (rank[next.status] === rank[current.status] &&
      next.occurred_at > current.occurred_at)
  )
    return next;
  return current;
}
async function lock(db: Sql, id: string, documentId: string) {
  await rows(db, 'SELECT id FROM document WHERE id=? FOR UPDATE', [documentId]);
  const [job] = await rows<Job>(
    db,
    'SELECT id,status,version,error_code,provider_message_id,send_started_at FROM document_parent_mail WHERE id=? AND document_id=? FOR UPDATE',
    [id, documentId],
  );
  return job;
}
async function promote(db: Sql, job: Job, provider: string, sentAt: string) {
  await write(
    db,
    `UPDATE document_parent_mail SET status='sent',sent_at=?,provider_message_id=?,error_code=NULL,last_error_code='DELIVERY_UNKNOWN',version=version+1 WHERE id=?`,
    [sentAt, provider, job.id],
  );
  await write(
    db,
    "INSERT INTO document_parent_mail_history(mail_id,version,action,status) VALUES(?,?,'sent','sent')",
    [job.id, job.version + 1],
  );
}
// Rebuild under the mail lock, including after a send commits over early events.
// The provider comparison is case-sensitive even on case-insensitive databases.
export async function summarize(db: Sql, id: string, provider: string) {
  const events = await rows<Evidence>(
    db,
    `SELECT event_type,occurred_at,detail,provider_message_id FROM document_parent_mail_delivery_event WHERE mail_id=? ORDER BY occurred_at,dedup_key FOR UPDATE`,
    [id],
  );
  let best: ParentMailDelivery | null = null;
  for (const e of events) {
    const status = statuses[e.event_type];
    if (status && e.provider_message_id === provider)
      best = mergeDelivery(best, {
        status,
        detail: e.detail,
        occurred_at: isoTime(e.occurred_at),
      });
  }
  if (events.length)
    await write(
      db,
      'UPDATE document_parent_mail SET delivery_status=?,delivery_detail=?,delivery_updated_at=? WHERE id=?',
      [
        best?.status ?? null,
        best?.detail ?? null,
        best ? sqlTime(best.occurred_at) : null,
        id,
      ],
    );
}
const unknown = (j: Job) =>
  j.status === 'failed' &&
  j.error_code === 'DELIVERY_UNKNOWN' &&
  j.provider_message_id === null;
export async function recordDelivery(pool: Pool, value: unknown) {
  const e = normalizeDelivery(value);
  const [ref] = await rows<{ document_id: string }>(
    pool,
    'SELECT document_id FROM document_parent_mail WHERE id=?',
    [e.id],
  );
  if (!ref) {
    console.warn('Unmatched SES event: 1');
    return;
  }
  await transaction(pool, async (db) => {
    const job = await lock(db, e.id, ref.document_id);
    if (!job) return;
    // A queued/cancelled job has no send to reconcile. Never retain evidence
    // that could later resolve an unrelated attempt.
    const inFlight =
      job.status === 'processing' &&
      job.send_started_at &&
      !job.provider_message_id;
    if (!inFlight && job.status !== 'sent' && !unknown(job)) return;
    await write(
      db,
      `INSERT INTO document_parent_mail_delivery_event(mail_id,provider_message_id,event_type,occurred_at,detail,dedup_key) VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE dedup_key=dedup_key`,
      [e.id, e.provider, e.kind, sqlTime(e.time), e.detail, e.key],
    );
    if (unknown(job)) await promote(db, job, e.provider, sqlTime(e.accepted));
    else if (job.status === 'sent') {
      if (job.provider_message_id !== e.provider) {
        console.warn('Mismatched SES provider: 1');
        return;
      }
    }
    await summarize(db, e.id, e.provider);
  });
}
export async function reconcileDelivery(pool: Pool) {
  const candidates = await rows<{ id: string; document_id: string }>(
    pool,
    `SELECT m.id,m.document_id FROM document_parent_mail m WHERE m.status='failed' AND m.error_code='DELIVERY_UNKNOWN' AND m.provider_message_id IS NULL AND EXISTS (SELECT 1 FROM document_parent_mail_delivery_event e WHERE e.mail_id=m.id) ORDER BY m.id LIMIT 20`,
  );
  for (const c of candidates)
    await transaction(pool, async (db) => {
      const job = await lock(db, c.id, c.document_id);
      if (!job || !unknown(job)) return;
      const [first] = await rows<Evidence>(
        db,
        `SELECT provider_message_id,occurred_at FROM document_parent_mail_delivery_event WHERE mail_id=? ORDER BY occurred_at,id LIMIT 1 FOR UPDATE`,
        [job.id],
      );
      if (!first) return;
      await promote(db, job, first.provider_message_id, first.occurred_at);
      await summarize(db, job.id, first.provider_message_id);
    });
}
