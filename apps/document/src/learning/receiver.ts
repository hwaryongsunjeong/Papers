import { database, rows, write, transaction, digest } from '@papers/server';
import { lmsLearningEnvelopeSchema } from '@papers/schemas';
type Pool = ReturnType<typeof database>;
const time = (v: string) =>
  new Date(v).toISOString().slice(0, 23).replace('T', ' ');
export class LearningReceiver {
  constructor(private readonly db: Pool) {}
  async accept(body: string): Promise<'stored' | 'duplicate'> {
    const event = lmsLearningEnvelopeSchema.parse(JSON.parse(body));
    const hash = digest(JSON.stringify(event)),
      p = event.payload,
      payloadHash = digest(JSON.stringify(p));
    return transaction(this.db, async (db) => {
      // Upsert acquires an exclusive lock, avoiding INSERT IGNORE shared-lock upgrade deadlocks.
      await write(
        db,
        `INSERT INTO document_inbox(event_id,consumer_name,event_type,source_hash) VALUES(?,'Document_Service',?,?) ON DUPLICATE KEY UPDATE event_id=VALUES(event_id)`,
        [event.event_id, event.type, hash],
      );
      const [inbox] = await rows<{
        source_hash: string;
        processed_at: string | null;
      }>(
        db,
        "SELECT source_hash,processed_at FROM document_inbox WHERE event_id=? AND consumer_name='Document_Service' FOR UPDATE",
        [event.event_id],
      );
      if (inbox.source_hash !== hash) throw new Error('EVENT_CONTENT_CONFLICT');
      if (inbox.processed_at) return 'duplicate';
      if (event.type === 'lms.learning_log.recorded') {
        const log = event.payload;
        await write(
          db,
          `INSERT INTO document_learning_log(log_id,event_time,user_id,content_id,event_name,progress_status,score,schema_version,batch_id,device_os,content_type,track_id,received_at,source_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE log_id=VALUES(log_id)`,
          [
            log.log_id,
            time(log.event_time),
            log.user_id,
            log.content_id,
            log.event_name,
            log.progress_status,
            log.score,
            log.schema_version,
            log.batch_id,
            log.device_os,
            log.content_type,
            log.track_id,
            time(log.received_at),
            payloadHash,
          ],
        );
      } else {
        await write(
          db,
          'INSERT INTO document_learning_detail(log_id,playback,answers,source_hash) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE log_id=VALUES(log_id)',
          [
            p.log_id,
            JSON.stringify(event.payload.playback),
            JSON.stringify(event.payload.answers),
            payloadHash,
          ],
        );
      }
      const table =
        event.type === 'lms.learning_log.recorded'
          ? 'document_learning_log'
          : 'document_learning_detail';
      const [copy] = await rows<{ source_hash: string }>(
        db,
        `SELECT source_hash FROM ${table} WHERE log_id=? FOR UPDATE`,
        [p.log_id],
      );
      if (copy.source_hash !== payloadHash)
        throw new Error('LOG_CONTENT_CONFLICT');
      await write(
        db,
        "UPDATE document_inbox SET processed_at=UTC_TIMESTAMP(3) WHERE event_id=? AND consumer_name='Document_Service'",
        [event.event_id],
      );
      return 'stored';
    });
  }
}
