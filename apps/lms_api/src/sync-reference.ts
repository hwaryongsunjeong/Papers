import { randomUUID } from 'node:crypto';
import { lmsReferenceRemovalSchema } from '@papers/schemas';
import {
  database,
  rows,
  transaction,
  write,
  digest,
  type Sql,
} from '@papers/server';
import { enqueueLearner, enqueueReference } from './reference.js';
import type { LmsReference } from '@papers/schemas';
type Data = LmsReference['data'];
export class ReferenceSyncError extends Error {
  constructor(
    code:
      | 'TRACK_NOT_FOUND'
      | 'LEARNER_MISSING'
      | 'EMPTY_CATALOG'
      | 'REMOVALS_PENDING'
      | 'INVALID_ARGUMENTS',
  ) {
    super(code);
  }
}
const trackQuery =
  'SELECT t.track_id AS entity_id,t.track_id,t.title,t.category_id,c.name AS category_name,t.difficulty,t.retired_at FROM track t JOIN category c ON c.id=t.category_id';
type Track = Omit<Extract<Data, { kind: 'track' }>, 'kind' | 'retired_at'> & {
  entity_id: string;
  retired_at: string | null;
};
async function snapshotTrack(
  tx: Sql,
  { entity_id, retired_at, ...fields }: Track,
) {
  return enqueueReference(tx, entity_id, {
    ...fields,
    kind: 'track',
    ...(retired_at
      ? {
          retired_at: new Date(
            retired_at.replace(' ', 'T') + 'Z',
          ).toISOString(),
        }
      : {}),
  });
}
export async function retireTrack(
  db: ReturnType<typeof database>,
  id: string,
  restore = false,
) {
  return transaction(db, async (tx) => {
    const [track] = await rows<{ retired_at: string | null }>(
      tx,
      'SELECT retired_at FROM track WHERE track_id=? FOR UPDATE',
      [id],
    );
    if (!track) throw new ReferenceSyncError('TRACK_NOT_FOUND');
    if (Boolean(track.retired_at) === !restore) return false;
    await write(
      tx,
      'UPDATE track SET retired_at=IF(?,NULL,UTC_TIMESTAMP(3)) WHERE track_id=?',
      [restore, id],
    );
    const [updated] = await rows<Track>(
      tx,
      trackQuery + ' WHERE t.track_id=?',
      [id],
    );
    return snapshotTrack(tx, updated);
  });
}
type State = { entity_kind: string; entity_id: string; revision: number };
export async function syncReferences(
  db: ReturnType<typeof database>,
  applyRemovals = false,
  report?: (candidates: State[]) => void,
) {
  let count = 0;
  // Entire snapshot is consistent; no browser endpoint or cross-service DB access.
  await transaction(db, async (tx) => {
    const seen = new Set<string>();
    const learners = await rows<{ user_id: string }>(
      tx,
      'SELECT user_id FROM learner ORDER BY user_id FOR SHARE',
    );
    for (const l of learners) {
      seen.add('learner:' + l.user_id);
      if (await enqueueLearner(tx, l.user_id)) count++;
    }
    const tracks = await rows<Track>(
      tx,
      trackQuery + ' ORDER BY t.track_id FOR SHARE',
    );
    for (const track of tracks) {
      seen.add('track:' + track.entity_id);
      if (await snapshotTrack(tx, track)) count++;
    }
    const queries = [
      [
        'section',
        'SELECT section_id AS entity_id,section_id,track_id,title,position FROM section ORDER BY section_id FOR SHARE',
      ],
      [
        'content',
        'SELECT content_id AS entity_id,content_id,track_id,section_id,content_type,title,difficulty,position,duration_sec FROM content ORDER BY content_id FOR SHARE',
      ],
      [
        'question',
        'SELECT question_id AS entity_id,question_id,content_id,position,prompt FROM question ORDER BY question_id FOR SHARE',
      ],
    ] as const;
    for (const [kind, sql] of queries)
      for (const row of await rows<
        Record<string, unknown> & { entity_id: string }
      >(tx, sql)) {
        const { entity_id, ...fields } = row;
        seen.add(kind + ':' + entity_id);
        const choices =
          kind === 'question'
            ? await rows(
                tx,
                'SELECT choice_index,text FROM choice WHERE question_id=? ORDER BY choice_index FOR SHARE',
                [entity_id],
              )
            : undefined;
        if (
          await enqueueReference(tx, entity_id, {
            ...fields,
            kind,
            ...(choices ? { choices } : {}),
          } as Data)
        )
          count++;
      }
    const states = await rows<State>(
      tx,
      'SELECT entity_kind,entity_id,revision FROM lms_reference_state WHERE removed_at IS NULL ORDER BY entity_kind,entity_id FOR UPDATE',
    );
    const missing = states.filter(
      (s) => !seen.has(s.entity_kind + ':' + s.entity_id),
    );
    if (missing.some((s) => s.entity_kind === 'learner'))
      throw new ReferenceSyncError('LEARNER_MISSING');
    if (!missing.length) return;
    report?.(missing);
    if (!applyRemovals || !tracks.length) {
      const code = applyRemovals ? 'EMPTY_CATALOG' : 'REMOVALS_PENDING';
      throw new ReferenceSyncError(code);
    }
    const removed_at = new Date().toISOString();
    for (const s of missing) {
      const payload = lmsReferenceRemovalSchema.parse({
        kind: s.entity_kind,
        entity_id: s.entity_id,
        revision: s.revision + 1,
        removed_at,
      });
      await write(
        tx,
        'UPDATE lms_reference_state SET revision=?,source_hash=?,removed_at=? WHERE entity_kind=? AND entity_id=?',
        [
          payload.revision,
          digest('removed'),
          removed_at.slice(0, 23).replace('T', ' '),
          payload.kind,
          payload.entity_id,
        ],
      );
      await write(
        tx,
        `INSERT INTO lms_outbox(event_id,log_id,event_type,payload) VALUES(?,NULL,'lms.reference.updated',?)`,
        [randomUUID(), JSON.stringify(payload)],
      );
      count++;
    }
  });
  return count;
}
