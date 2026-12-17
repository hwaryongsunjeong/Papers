import { z } from 'zod';
import { lmsIdSchema } from './catalog';
export const lmsLearnerSchema = z.object({
  user_id: lmsIdSchema,
  name: z.string().min(1).max(100),
  consent: z.object({
    granted: z.boolean(),
    updated_at: z.iso.datetime(),
    version: z.number().int().positive().default(1),
  }),
  guardian_email_masked: z.string().max(254),
});
export const lmsLearnersSchema = z.object({ items: z.array(lmsLearnerSchema) });
export const lmsEnrollmentSchema = z.object({
  track_id: lmsIdSchema,
  enrolled_at: z.iso.datetime(),
  last_content_id: lmsIdSchema.nullable(),
  completed_content_ids: z.array(lmsIdSchema),
  progress: z.number().int().min(0).max(100),
  completed: z.boolean(),
  completed_at: z.iso.datetime().nullable(),
});
export const lmsEnrollmentsSchema = z.object({
  items: z.array(lmsEnrollmentSchema),
});
export type LmsLearner = z.infer<typeof lmsLearnerSchema>;
export type LmsEnrollment = z.infer<typeof lmsEnrollmentSchema>;
