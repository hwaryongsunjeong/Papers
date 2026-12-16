import { randomUUID } from 'node:crypto';
import { database, rows, write, transaction } from '@papers/server';
import { lmsEventEnvelopeSchema, type LmsEventEnvelope } from '@papers/schemas';
export type Publish = (event: LmsEventEnvelope) => Promise<void>;
type Pool = ReturnType<typeof database>;
type Pending = {
  event_id: string;
  event_type: string;
  payload: unknown;
  log_id: string | null;
  created_at: string;
  attempts: number;
};
const utc = (v: string) => new Date(v.replace(' ', 'T') + 'Z').toISOString();
export class OutboxPublisher {
  constructor(
    private readonly db: Pool,
    private readonly publish: Publish,
  ) {}
  async runOnce(): Promise<'idle' | 'published' | 'retry' | 'blocked'> {
    const lease = randomUUID();
    const row = await transaction(this.db, async (db) => {
      const [next] = await rows<Pending>(
        db,
        `SELECT o.event_id,o.event_type,o.payload,o.attempts,o.log_id,o.created_at FROM lms_outbox o WHERE o.published_at IS NULL AND o.blocked_at IS NULL AND o.available_at<=UTC_TIMESTAMP(3) AND (o.leased_until IS NULL OR o.leased_until<UTC_TIMESTAMP(3)) ORDER BY o.available_at,o.event_id LIMIT 1 FOR UPDATE SKIP LOCKED`,
      );
      if (!next) return null;
      await write(
        db,
        'UPDATE lms_outbox SET lease_token=?,leased_until=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 60 SECOND),attempts=attempts+1 WHERE event_id=?',
        [lease, next.event_id],
      );
      if (!next.log_id) return { ...next, event_time: next.created_at };
      const [source] = await rows<{ event_time: string }>(
        db,
        'SELECT event_time FROM learning_log WHERE log_id=?',
        [next.log_id],
      );
      if (!source) throw new Error('Missing source log');
      return { ...next, event_time: source.event_time };
    });
    if (!row) return 'idle';
    let event: LmsEventEnvelope;
    try {
      event = lmsEventEnvelopeSchema.parse({
        event_id: row.event_id,
        type: row.event_type,
        version: 1,
        occurred_at: utc(row.event_time),
        producer: 'lms_api',
        payload:
          typeof row.payload === 'string'
            ? JSON.parse(row.payload)
            : row.payload,
      });
    } catch {
      await write(
        this.db,
        "UPDATE lms_outbox SET blocked_at=UTC_TIMESTAMP(3),last_error_code='INVALID_EVENT',lease_token=NULL,leased_until=NULL WHERE event_id=? AND lease_token=? AND published_at IS NULL",
        [row.event_id, lease],
      );
      return 'blocked';
    }
    try {
      await this.publish(event);
    } catch {
      const delay = Math.min(300, 2 ** Math.min(row.attempts + 1, 9));
      await write(
        this.db,
        `UPDATE lms_outbox SET available_at=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL ${delay} SECOND),last_error_code='PUBLISH_FAILED',lease_token=NULL,leased_until=NULL WHERE event_id=? AND lease_token=? AND published_at IS NULL`,
        [row.event_id, lease],
      );
      return 'retry';
    }
    // If this update fails after SNS accepted it, lease expiry retries the SAME event_id.
    await write(
      this.db,
      'UPDATE lms_outbox SET published_at=UTC_TIMESTAMP(3),last_error_code=NULL,lease_token=NULL,leased_until=NULL WHERE event_id=? AND lease_token=? AND published_at IS NULL',
      [row.event_id, lease],
    );
    return 'published';
  }
}
