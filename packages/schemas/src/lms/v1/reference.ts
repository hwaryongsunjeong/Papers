import { z } from 'zod';
import { lmsIdSchema } from './catalog';
export const lmsConsentChangeSchema = z.strictObject({
  request_id: z.uuid(),
  granted: z.boolean(),
  expected_version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
});
export type LmsConsentChange = z.infer<typeof lmsConsentChangeSchema>;
export const lmsCurrentConsentSchema = z.object({
  user_id: lmsIdSchema,
  guardian_email: z.email().max(254),
  granted: z.boolean(),
  version: z.number().int().positive(),
  updated_at: z.iso.datetime(),
});
const id = lmsIdSchema;
const name = z.string().min(1).max(200);
const data = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('learner'),
    user_id: id,
    name: z.string().min(1).max(100),
    guardian_email: z.email().max(254),
    consent: z.object({
      granted: z.boolean(),
      version: z.number().int().positive(),
      updated_at: z.iso.datetime(),
    }),
  }),
  z.object({
    kind: z.literal('track'),
    retired_at: z.iso.datetime().optional(),
    track_id: id,
    title: name,
    category_id: id,
    category_name: z.string().max(40),
    difficulty: z.enum(['basic', 'intermediate', 'advanced']),
  }),
  z.object({
    kind: z.literal('section'),
    section_id: id,
    track_id: id,
    title: name,
    position: z.number().int().positive(),
  }),
  z.object({
    kind: z.literal('content'),
    content_id: id,
    track_id: id,
    section_id: id.nullable(),
    content_type: z.enum(['track', 'video', 'quiz']),
    title: name,
    difficulty: z.enum(['basic', 'intermediate', 'advanced']),
    position: z.number().int().positive().nullable(),
    duration_sec: z.number().int().positive().nullable(),
  }),
  z.object({
    kind: z.literal('question'),
    question_id: id,
    content_id: id,
    position: z.number().int().positive(),
    prompt: z.string().min(1).max(2000),
    choices: z
      .array(
        z.object({
          choice_index: z.number().int().nonnegative(),
          text: z.string().max(1000),
        }),
      )
      .max(100),
  }),
]);
export const lmsReferenceSchema = z
  .object({
    entity_id: id,
    revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    data,
  })
  .superRefine((p, ctx) => {
    const d = p.data;
    const key =
      d.kind === 'learner'
        ? d.user_id
        : d.kind === 'track'
          ? d.track_id
          : d.kind === 'section'
            ? d.section_id
            : d.kind === 'content'
              ? d.content_id
              : d.question_id;
    if (p.entity_id !== key)
      ctx.addIssue({ code: 'custom', message: 'Reference identity mismatch' });
  });
export type LmsReference = z.infer<typeof lmsReferenceSchema>;

export const lmsReferenceRemovalSchema = z.strictObject({
  entity_id: id,
  revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  kind: z.enum(['track', 'section', 'content', 'question']),
  removed_at: z.iso.datetime(),
});
export const lmsReferenceEventSchema = z.union([
  lmsReferenceSchema.safeExtend({ removed_at: z.never().optional() }),
  lmsReferenceRemovalSchema,
]);
