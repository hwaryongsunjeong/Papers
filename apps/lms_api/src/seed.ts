import { seedLearners } from './seed-learners.js';
import { readFile } from 'node:fs/promises';
import {
  database,
  rows,
  transaction,
  write,
  safeDiagnosticCode,
} from '@papers/server';
import {
  lmsCategoriesSchema,
  lmsIdSchema,
  lmsTrackDetailSchema,
} from '@papers/schemas';
import { z } from 'zod';
const questionSchema = z
  .object({
    question_id: lmsIdSchema,
    position: z.number().int().positive(),
    prompt: z.string().min(1).max(2000),
    choices: z.array(z.string().min(1).max(1000)).min(2),
    correct_choice_index: z.number().int().nonnegative(),
    explanation: z.string().max(2000),
  })
  .refine((q) => q.correct_choice_index < q.choices.length);
const seedTrackSchema = lmsTrackDetailSchema
  .omit({
    category_name: true,
    counts: true,
    rating_average: true,
    review_count: true,
    sections: true,
  })
  .extend({
    sections: z.array(
      z.object({
        section_id: lmsIdSchema,
        title: z.string().min(1).max(200),
        position: z.number().int().positive(),
        contents: z.array(
          z.discriminatedUnion('content_type', [
            z.object({
              content_type: z.literal('video'),
              content_id: lmsIdSchema,
              title: z.string().min(1).max(200),
              position: z.number().int().positive(),
              duration_sec: z.number().int().positive(),
              summary: z.string().max(2000),
            }),
            z.object({
              content_type: z.literal('quiz'),
              content_id: lmsIdSchema,
              title: z.string().min(1).max(200),
              position: z.number().int().positive(),
              questions: z.array(questionSchema),
            }),
          ]),
        ),
      }),
    ),
  });
async function seed() {
  const source = z
    .object({
      categories: lmsCategoriesSchema.shape.items,
      tracks: z.array(seedTrackSchema),
    })
    .parse(
      JSON.parse(
        await readFile(
          new URL('../seed/catalog.json', import.meta.url),
          'utf8',
        ),
      ),
    );
  const db = database('lms');
  try {
    await transaction(db, async (tx) => {
      for (const c of source.categories) {
        if (
          !(await rows(tx, 'SELECT id FROM category WHERE id=?', [c.id])).length
        )
          await write(tx, 'INSERT INTO category(id,name) VALUES (?,?)', [
            c.id,
            c.name,
          ]);
      }
      for (const t of source.tracks) {
        // Reruns preserve any existing track, including its curriculum and future learner data.
        if (
          (
            await rows(tx, 'SELECT track_id FROM track WHERE track_id=?', [
              t.track_id,
            ])
          ).length
        )
          continue;
        await write(
          tx,
          `INSERT INTO track(track_id,title,category_id,difficulty,instructor_name,subtitle,instructor_bio,description,goals,audience,tags,thumbnail_theme,badge,grade_label,updated_label) VALUES (${Array(15).fill('?').join(',')})`,
          [
            t.track_id,
            t.title,
            t.category_id,
            t.difficulty,
            t.instructor_name,
            t.subtitle,
            t.instructor_bio,
            JSON.stringify(t.description),
            JSON.stringify(t.goals),
            JSON.stringify(t.audience),
            JSON.stringify(t.tags),
            t.thumbnail_theme,
            t.badge,
            t.grade_label,
            t.updated_label,
          ],
        );
        await write(
          tx,
          "INSERT INTO content(content_id,content_type,track_id,title,difficulty,track_name) VALUES (?,'track',?,?,?,?)",
          [t.track_content_id, t.track_id, t.title, t.difficulty, t.title],
        );
        for (const s of t.sections) {
          await write(
            tx,
            'INSERT INTO section(section_id,track_id,title,position) VALUES (?,?,?,?)',
            [s.section_id, t.track_id, s.title, s.position],
          );
          for (const c of s.contents) {
            await write(
              tx,
              'INSERT INTO content(content_id,content_type,track_id,section_id,position,title,duration_sec,summary,difficulty,track_name) VALUES (?,?,?,?,?,?,?,?,?,?)',
              [
                c.content_id,
                c.content_type,
                t.track_id,
                s.section_id,
                c.position,
                c.title,
                c.content_type === 'video' ? c.duration_sec : null,
                c.content_type === 'video' ? c.summary : null,
                t.difficulty,
                t.title,
              ],
            );
            if (c.content_type === 'quiz')
              for (const q of c.questions) {
                await write(
                  tx,
                  'INSERT INTO question(question_id,content_id,position,prompt,correct_choice_index,explanation) VALUES (?,?,?,?,?,?)',
                  [
                    q.question_id,
                    c.content_id,
                    q.position,
                    q.prompt,
                    q.correct_choice_index,
                    q.explanation,
                  ],
                );
                for (const [index, text] of q.choices.entries())
                  await write(
                    tx,
                    'INSERT INTO choice(question_id,choice_index,text) VALUES (?,?,?)',
                    [q.question_id, index, text],
                  );
              }
          }
        }
      }
      await seedLearners(tx);
    });
    console.log('LMS catalog seed completed; existing tracks preserved.');
  } finally {
    await db.end();
  }
}
seed().catch((error: unknown) => {
  console.error(
    error instanceof z.ZodError
      ? error.issues.map((issue) => ({
          path: issue.path.join('.'),
          code: issue.code,
        }))
      : safeDiagnosticCode((error as { code?: string })?.code),
  );
  console.error('LMS seed failed; inspect seed and database configuration.');
  process.exitCode = 1;
});
