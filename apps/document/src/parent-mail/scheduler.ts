import { randomUUID } from 'node:crypto';
import { rows, write, transaction, type database } from '@papers/server';
import { parentMailDispatchEventSchema } from '@papers/schemas';
import { isoTime } from '../dashboard/period.js';
import { reconcileDelivery } from './delivery.js';
export class ParentMailScheduler {
  constructor(private readonly db: ReturnType<typeof database>) {}
  async runOnce() {
    await reconcileDelivery(this.db);
    const candidates = await rows<{ id: string; document_id: string }>(
      this.db,
      `SELECT id,document_id FROM document_parent_mail WHERE status IN ('queued','scheduled','processing') AND available_at<=UTC_TIMESTAMP(3) AND (scheduled_at IS NULL OR scheduled_at<=UTC_TIMESTAMP(3)) AND dispatch_after<=UTC_TIMESTAMP(3) AND (leased_until IS NULL OR leased_until<=UTC_TIMESTAMP(3)) ORDER BY dispatch_after,id LIMIT 20`,
    );
    let count = 0;
    for (const candidate of candidates) {
      const dispatched = await transaction(this.db, async (db) => {
        // Same lock order as API cancellation and consumer transitions.
        await rows(db, 'SELECT id FROM document WHERE id=? FOR UPDATE', [
          candidate.document_id,
        ]);
        const [job] = await rows<{
          id: string;
          document_id: string;
          source_version: number;
          dispatch_version: number;
          now: string;
        }>(
          db,
          `SELECT id,document_id,source_version,dispatch_version,UTC_TIMESTAMP(3) AS now FROM document_parent_mail WHERE id=? AND status IN ('queued','scheduled','processing') AND available_at<=UTC_TIMESTAMP(3) AND (scheduled_at IS NULL OR scheduled_at<=UTC_TIMESTAMP(3)) AND dispatch_after<=UTC_TIMESTAMP(3) AND (leased_until IS NULL OR leased_until<=UTC_TIMESTAMP(3)) FOR UPDATE`,
          [candidate.id],
        );
        if (!job) return false;
        const event = parentMailDispatchEventSchema.parse({
          event_id: randomUUID(),
          type: 'document.parent_mail.dispatch',
          version: 1,
          producer: 'document',
          occurred_at: isoTime(job.now),
          payload: {
            mail_id: job.id,
            document_id: job.document_id,
            source_version: job.source_version,
            dispatch_version: job.dispatch_version + 1,
          },
        });
        await write(
          db,
          'INSERT INTO document_outbox(event_id,event_type,aggregate_id,payload) VALUES(?,?,?,?)',
          [event.event_id, event.type, job.id, JSON.stringify(event.payload)],
        );
        // DEFAULT: recover lost dispatches every 10 minutes; consumers fence older generations.
        await write(
          db,
          'UPDATE document_parent_mail SET dispatch_version=dispatch_version+1,dispatch_after=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 10 MINUTE) WHERE id=?',
          [job.id],
        );
        return true;
      });
      if (dispatched) count++;
    }
    return count;
  }
}
