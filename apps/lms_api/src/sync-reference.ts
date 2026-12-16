import { database, rows, transaction } from '@papers/server';
import { enqueueLearner, enqueueReference } from './reference.js';
import type { LmsReference } from '@papers/schemas';
type Data = LmsReference['data'];
export async function syncReferences(db: ReturnType<typeof database>) {
  let count = 0;
  // Entire snapshot is consistent; no browser endpoint or cross-service DB access.
  await transaction(db, async (tx) => {
    const learners = await rows<{ user_id: string }>(
      tx,
      'SELECT user_id FROM learner ORDER BY user_id',
    );
    for (const l of learners) if (await enqueueLearner(tx, l.user_id)) count++;
    const queries = [
      [
        'track',
        `SELECT t.track_id AS entity_id,t.track_id,t.title,t.category_id,c.name AS category_name,t.difficulty FROM track t JOIN category c ON c.id=t.category_id ORDER BY t.track_id`,
      ],
      [
        'section',
        'SELECT section_id AS entity_id,section_id,track_id,title,position FROM section ORDER BY section_id',
      ],
      [
        'content',
        'SELECT content_id AS entity_id,content_id,track_id,section_id,content_type,title,difficulty,position,duration_sec FROM content ORDER BY content_id',
      ],
      [
        'question',
        'SELECT question_id AS entity_id,question_id,content_id,position,prompt FROM question ORDER BY question_id',
      ],
    ] as const;
    for (const [kind, sql] of queries)
      for (const row of await rows<
        Record<string, unknown> & { entity_id: string }
      >(tx, sql)) {
        const { entity_id, ...fields } = row;
        const choices =
          kind === 'question'
            ? await rows(
                tx,
                'SELECT choice_index,text FROM choice WHERE question_id=? ORDER BY choice_index',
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
  });
  return count;
}
