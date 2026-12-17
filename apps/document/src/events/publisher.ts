import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { database, rows, write, transaction } from '@papers/server';
import {
  documentChangedEventSchema,
  documentExportRequestedEventSchema,
  parentMailEventSchema,
  type ParentMailEvent,
  type DocumentChangedEvent,
} from '@papers/schemas';
export type DocumentEvent =
  | ParentMailEvent
  | DocumentChangedEvent
  | import('zod').infer<typeof documentExportRequestedEventSchema>;
export const outboxSelectors = [
  'document.document.changed',
  'document.export.requested',
  'document.parent_mail.requested',
  'document.parent_mail.cancelled',
  'document.parent_mail.dispatch',
  'parent-mail',
] as const;
export type OutboxSelector = (typeof outboxSelectors)[number];
const eventSchema = z.union([
  documentChangedEventSchema,
  documentExportRequestedEventSchema,
  parentMailEventSchema,
]);
export type Publish = (event: DocumentEvent) => Promise<void>;
type Pool = ReturnType<typeof database>;
type Pending = {
  event_id: string;
  event_type: string;
  payload: unknown;
  aggregate_id: string;
  occurred_at: string;
  attempts: number;
};
const utc = (v: string) => new Date(v.replace(' ', 'T') + 'Z').toISOString();
export class DocumentOutboxPublisher {
  constructor(
    private readonly db: Pool,
    private readonly publish: Publish,
    private readonly eventType: OutboxSelector = 'document.document.changed',
  ) {}
  async runOnce(
    eventId?: string,
  ): Promise<'idle' | 'published' | 'retry' | 'blocked' | 'lease_lost'> {
    // DEFAULT: 60-second lease exceeds the bounded 10-second SNS request.
    const types =
      this.eventType === 'parent-mail'
        ? [
            'document.parent_mail.requested',
            'document.parent_mail.cancelled',
            'document.parent_mail.dispatch',
          ]
        : [this.eventType];
    const lease = randomUUID();
    const row = await transaction(this.db, async (db) => {
      const [next] = await rows<Pending>(
        db,
        `SELECT o.event_id,o.event_type,o.payload,o.attempts,o.aggregate_id,o.occurred_at FROM document_outbox o WHERE o.event_type IN (${types.map(() => '?').join(',')}) AND o.published_at IS NULL AND o.blocked_at IS NULL AND o.available_at<=UTC_TIMESTAMP(3) AND (o.leased_until IS NULL OR o.leased_until<UTC_TIMESTAMP(3)) ${eventId ? 'AND o.event_id=?' : ''} ORDER BY o.available_at,o.event_id LIMIT 1 FOR UPDATE SKIP LOCKED`,
        eventId ? [...types, eventId] : types,
      );
      if (!next) return null;
      await write(
        db,
        'UPDATE document_outbox SET lease_token=?,leased_until=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 60 SECOND),attempts=attempts+1 WHERE event_id=?',
        [lease, next.event_id],
      );
      return next;
    });
    if (!row) return 'idle';
    let event: DocumentEvent;
    try {
      event = eventSchema.parse({
        event_id: row.event_id,
        type: row.event_type,
        version: 1,
        occurred_at: utc(row.occurred_at),
        producer: 'document',
        payload:
          typeof row.payload === 'string'
            ? JSON.parse(row.payload)
            : row.payload,
      });
      if (
        (event.type === 'document.export.requested'
          ? event.payload.export_id
          : 'mail_id' in event.payload
            ? event.payload.mail_id
            : event.payload.document_id) !== row.aggregate_id
      )
        throw new Error('Aggregate mismatch');
    } catch {
      await write(
        this.db,
        "UPDATE document_outbox SET blocked_at=UTC_TIMESTAMP(3),last_error_code='INVALID_EVENT',lease_token=NULL,leased_until=NULL WHERE event_id=? AND lease_token=? AND published_at IS NULL",
        [row.event_id, lease],
      );
      return 'blocked';
    }
    try {
      await this.publish(event);
    } catch {
      // DEFAULT: retry transport failures with exponential backoff capped at 5 minutes.
      const delay = Math.min(300, 2 ** Math.min(row.attempts + 1, 9));
      await write(
        this.db,
        `UPDATE document_outbox SET available_at=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL ${delay} SECOND),last_error_code='PUBLISH_FAILED',lease_token=NULL,leased_until=NULL WHERE event_id=? AND lease_token=? AND published_at IS NULL`,
        [row.event_id, lease],
      );
      return 'retry';
    }
    // If this update fails after SNS accepted it, lease expiry retries the SAME event_id.
    const result = await write(
      this.db,
      'UPDATE document_outbox SET published_at=UTC_TIMESTAMP(3),last_error_code=NULL,lease_token=NULL,leased_until=NULL WHERE event_id=? AND lease_token=? AND published_at IS NULL',
      [row.event_id, lease],
    );
    return result.affectedRows === 1 ? 'published' : 'lease_lost';
  }
}
