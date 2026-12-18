import { z } from 'zod';

export const lmsIdSchema = z
  .string()
  .min(1)
  .max(20)
  .regex(/^[a-zA-Z0-9_-]+$/);
export const lmsDifficultySchema = z.enum([
  'basic',
  'intermediate',
  'advanced',
]);
const count = z.number().int().nonnegative();
export const lmsTrackQuerySchema = z.strictObject({
  category_id: lmsIdSchema.optional(),
  difficulty: lmsDifficultySchema.optional(),
  q: z.string().trim().max(200).optional(),
});
export const lmsCategoriesSchema = z.object({
  items: z.array(
    z.object({ id: lmsIdSchema, name: z.string().min(1).max(40) }),
  ),
});
export const lmsTrackSummarySchema = z.object({
  track_id: lmsIdSchema,
  title: z.string().min(1).max(200),
  category_id: lmsIdSchema,
  category_name: z.string().min(1).max(40),
  difficulty: lmsDifficultySchema,
  counts: z.object({
    sections: count,
    videos: count,
    quizzes: count,
    questions: count,
    video_sec: count,
  }),
  rating_average: z.number().min(1).max(5).nullable(),
  review_count: count,
  subtitle: z.string().max(200).nullable(),
  instructor_name: z.string().max(200).nullable(),
  tags: z.array(z.string()),
  thumbnail_theme: z.string().max(20).nullable(),
  badge: z.string().max(20).nullable(),
  grade_label: z.string().max(100).nullable(),
  updated_label: z.string().max(100).nullable(),
});
const content = {
  content_id: lmsIdSchema,
  position: z.number().int().positive(),
  title: z.string().min(1).max(200),
};
export const lmsContentSummarySchema = z.discriminatedUnion('content_type', [
  z.object({
    ...content,
    content_type: z.literal('video'),
    duration_sec: z.number().int().positive(),
    summary: z.string().max(2000).nullable(),
  }),
  z.object({
    ...content,
    content_type: z.literal('quiz'),
    question_count: count,
  }),
]);
export const lmsTrackDetailSchema = lmsTrackSummarySchema.extend({
  retired_at: z.iso.datetime().optional(),
  track_content_id: lmsIdSchema,
  description: z.array(z.string()),
  goals: z.array(z.string()),
  audience: z.array(z.string()),
  instructor_bio: z.string().max(2000).nullable(),
  sections: z.array(
    z.object({
      section_id: lmsIdSchema,
      title: z.string().min(1).max(200),
      position: z.number().int().positive(),
      contents: z.array(lmsContentSummarySchema),
    }),
  ),
});
export const lmsTracksSchema = z.object({
  items: z.array(lmsTrackSummarySchema),
});
export const lmsErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  trace_id: z.string(),
});
export type LmsTrackQuery = z.infer<typeof lmsTrackQuerySchema>;
export type LmsTrackSummary = z.infer<typeof lmsTrackSummarySchema>;
export type LmsTrackDetail = z.infer<typeof lmsTrackDetailSchema>;
export type LmsCategories = z.infer<typeof lmsCategoriesSchema>;
