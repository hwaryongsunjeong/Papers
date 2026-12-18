import { database, rows, write, transaction, digest } from '@papers/server';
import { lmsEventEnvelopeSchema } from '@papers/schemas';
type Pool = ReturnType<typeof database>;
const time = (v: string) =>
  new Date(v).toISOString().slice(0, 23).replace('T', ' ');
export class LearningReceiver {
  constructor(private readonly db: Pool) {}
  async accept(body: string): Promise<'stored' | 'duplicate'> {
    const event = lmsEventEnvelopeSchema.parse(JSON.parse(body));
    const hash = digest(JSON.stringify(event)),
      payloadHash = digest(JSON.stringify(event.payload));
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
      if (event.type === 'lms.review.changed') {
        const r = event.payload;
        await write(
          db,
          `INSERT INTO document_lms_review(review_id,user_id,track_id,rating,text,completed_at_review,source_version,source_created_at,source_updated_at,analysis,mentions,source_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE review_id=document_lms_review.review_id`,
          [
            r.review_id,
            r.user_id,
            r.track_id,
            r.rating,
            r.text,
            r.completed_at_review,
            r.source_version,
            time(r.source_created_at),
            time(r.source_updated_at),
            JSON.stringify(r.analysis),
            JSON.stringify(r.mentions),
            payloadHash,
          ],
        );
        const [copy] = await rows<{
          user_id: string;
          track_id: string;
          source_version: number;
          source_hash: string;
          completed_at_review: number;
          source_created_at: string;
        }>(
          db,
          'SELECT user_id,track_id,source_version,source_hash,completed_at_review,source_created_at FROM document_lms_review WHERE review_id=? FOR UPDATE',
          [r.review_id],
        );
        if (
          !copy ||
          copy.user_id !== r.user_id ||
          copy.track_id !== r.track_id ||
          Boolean(copy.completed_at_review) !== r.completed_at_review ||
          time(copy.source_created_at.replace(' ', 'T') + 'Z') !==
            time(r.source_created_at)
        )
          throw new Error('REVIEW_IDENTITY_CONFLICT');
        if (
          copy.source_version === r.source_version &&
          copy.source_hash !== payloadHash
        )
          throw new Error('REVIEW_CONTENT_CONFLICT');
        if (copy.source_version < r.source_version)
          await write(
            db,
            'UPDATE document_lms_review SET rating=?,text=?,source_version=?,source_updated_at=?,analysis=?,mentions=?,source_hash=? WHERE review_id=?',
            [
              r.rating,
              r.text,
              r.source_version,
              time(r.source_updated_at),
              JSON.stringify(r.analysis),
              JSON.stringify(r.mentions),
              payloadHash,
              r.review_id,
            ],
          );
        await write(
          db,
          "UPDATE document_inbox SET processed_at=UTC_TIMESTAMP(3) WHERE event_id=? AND consumer_name='Document_Service'",
          [event.event_id],
        );
        return 'stored';
      }
      if (event.type === 'lms.reference.updated') {
        const ref = event.payload;
        const kind = 'data' in ref ? ref.data.kind : ref.kind;
        if ('data' in ref)
          await write(
            db,
            `INSERT INTO document_lms_reference(entity_kind,entity_id,revision,payload,source_hash,occurred_at) VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE entity_id=VALUES(entity_id)`,
            [
              ref.data.kind,
              ref.entity_id,
              ref.revision,
              JSON.stringify(ref.data),
              payloadHash,
              time(event.occurred_at),
            ],
          );
        const [copy] = await rows<{ revision: number; source_hash: string }>(
          db,
          'SELECT revision,source_hash FROM document_lms_reference WHERE entity_kind=? AND entity_id=? FOR UPDATE',
          [kind, ref.entity_id],
        );
        if (!copy) throw new Error('REFERENCE_NOT_YET_RECEIVED');
        if (copy.revision === ref.revision && copy.source_hash !== payloadHash)
          throw new Error('REFERENCE_CONTENT_CONFLICT');
        if (copy.revision < ref.revision) {
          if (!('data' in ref)) {
            await write(
              db,
              'UPDATE document_lms_reference SET revision=?,removed_at=?,source_hash=?,occurred_at=? WHERE entity_kind=? AND entity_id=?',
              [
                ref.revision,
                time(ref.removed_at),
                payloadHash,
                time(event.occurred_at),
                kind,
                ref.entity_id,
              ],
            );
          } else
            await write(
              db,
              'UPDATE document_lms_reference SET revision=?,payload=?,removed_at=NULL,source_hash=?,occurred_at=? WHERE entity_kind=? AND entity_id=?',
              [
                ref.revision,
                JSON.stringify(ref.data),
                payloadHash,
                time(event.occurred_at),
                kind,
                ref.entity_id,
              ],
            );
        }
        await write(
          db,
          "UPDATE document_inbox SET processed_at=UTC_TIMESTAMP(3) WHERE event_id=? AND consumer_name='Document_Service'",
          [event.event_id],
        );
        return 'stored';
      }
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
            event.payload.log_id,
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
        [event.payload.log_id],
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
