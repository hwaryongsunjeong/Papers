import { z } from 'zod';
import { learningDetailSchema, learningLogSchema } from './events';
import { lmsReferenceEventSchema, lmsReferenceSchema } from './reference';

export const recoveryKindSchema = z.enum([
  'learner',
  'track',
  'section',
  'content',
  'question',
]);
const cursor = z.string().min(1).max(1024);
const limit = (max: number) =>
  z
    .string()
    .regex(/^[1-9]\d{0,3}$/)
    .transform(Number)
    .pipe(z.number().max(max))
    .default(100);
export const referenceRecoveryQuerySchema = z.strictObject({
  replay: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  entity: z
    .union([
      recoveryKindSchema.transform((value) => [value]),
      z.array(recoveryKindSchema).min(1).max(5),
    ])
    .optional(),
  cursor: cursor.optional(),
  limit: limit(500),
});
export const logRecoveryQuerySchema = z.strictObject({
  after: z.iso
    .datetime()
    .refine((v) => /^\d{4}-.*:\d\d(?:\.\d{1,3})?Z$/.test(v))
    .optional(),
  include_detail: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  cursor: cursor.optional(),
  limit: limit(1000),
});
export const referenceRecoveryPageSchema = z.strictObject({
  items: z.array(lmsReferenceEventSchema).max(500),
  next_cursor: cursor.nullable(),
});
export const logRecoveryPageSchema = z.strictObject({
  items: z
    .array(
      z
        .strictObject({
          log: learningLogSchema,
          detail: learningDetailSchema.nullable(),
        })
        .refine(
          ({ log, detail }) =>
            !detail ||
            (log.log_id === detail.log_id &&
              (detail.playback
                ? log.content_type === 'video'
                : log.event_name === 'quiz_submit')),
        ),
    )
    .max(1000),
  next_cursor: cursor.nullable(),
});

export const referenceReplayItemSchema = z
  .strictObject({
    reference: lmsReferenceEventSchema,
    occurred_at: z.iso.datetime(),
    previous: lmsReferenceSchema.nullable(),
  })
  .refine(({ reference: r, previous: p }) =>
    'data' in r
      ? p === null
      : p !== null &&
        p.entity_id === r.entity_id &&
        p.data.kind === r.kind &&
        p.revision + 1 === r.revision,
  );
export const referenceReplayPageSchema = z.strictObject({
  items: z.array(referenceReplayItemSchema).max(500),
  next_cursor: cursor.nullable(),
});
export type ReferenceReplayItem = z.infer<typeof referenceReplayItemSchema>;
export type LogRecoveryItem = z.infer<
  typeof logRecoveryPageSchema
>['items'][number];
