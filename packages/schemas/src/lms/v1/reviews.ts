import { z } from 'zod';
import { lmsIdSchema } from './catalog';
export const lmsReviewRatingSchema = z.number().int().min(1).max(5);
const text = z.string().trim().min(1).max(2000);
const version = z.number().int().positive().max(4294967295);
export const lmsReviewWriteSchema = z.strictObject({
  rating: lmsReviewRatingSchema,
  text,
  request_id: z.uuid(),
  expected_version: z.number().int().min(0).max(4294967295),
});
export type LmsReviewWrite = z.infer<typeof lmsReviewWriteSchema>;
export const lmsReviewSchema = z.object({
  review_id: z.uuid(),
  user_id: lmsIdSchema,
  track_id: lmsIdSchema,
  learner_name: z.string().min(1).max(100),
  rating: lmsReviewRatingSchema,
  text,
  completed_at_review: z.boolean(),
  version,
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
});
export type LmsReview = z.infer<typeof lmsReviewSchema>;
export const lmsReviewSortSchema = z.enum([
  'created_at:desc',
  'rating:desc',
  'rating:asc',
]);
export const lmsReviewQuerySchema = z.strictObject({
  sort: lmsReviewSortSchema.default('created_at:desc'),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).max(1500).optional(),
});
export type LmsReviewQuery = z.infer<typeof lmsReviewQuerySchema>;
export const lmsReviewsSchema = z.object({
  items: z.array(lmsReviewSchema),
  next_cursor: z.string().nullable(),
});
export const lmsOwnReviewSchema = z.object({
  review: lmsReviewSchema.nullable(),
  can_review: z.boolean(),
});
// Score bounds remain unspecified; do not invent a normalized scale.
export const lmsReviewAnalysisSchema = z.object({
  status: z.enum(['pending', 'completed', 'failed']),
  sentiment: z.enum(['positive', 'negative', 'neutral']).nullable(),
  sentiment_score: z.number().finite().nullable(),
  model_name: z.string().max(200).nullable(),
  model_version: z.string().max(200).nullable(),
  analyzed_at: z.iso.datetime().nullable(),
});
export const lmsReviewMentionsSchema = z
  .array(
    z.object({
      aspect_key: z.string().min(1).max(50),
      polarity: z.enum(['positive', 'negative']),
      keyword: z.string().min(1).max(2000),
      content_id: lmsIdSchema.nullable(),
    }),
  )
  .max(100);
export const lmsReviewEventSchema = z
  .object({
    review_id: z.uuid(),
    user_id: lmsIdSchema,
    track_id: lmsIdSchema,
    rating: lmsReviewRatingSchema,
    text,
    completed_at_review: z.boolean(),
    source_created_at: z.iso.datetime(),
    source_updated_at: z.iso.datetime(),
    source_version: version,
    analysis: lmsReviewAnalysisSchema,
    mentions: lmsReviewMentionsSchema,
  })
  .superRefine((p, ctx) => {
    if (
      p.analysis.status !== 'completed' &&
      (p.analysis.sentiment !== null ||
        p.analysis.sentiment_score !== null ||
        p.analysis.analyzed_at !== null ||
        p.mentions.length > 0)
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Unfinished analysis must not contain results',
      });
    if (
      p.analysis.status === 'completed' &&
      (p.analysis.sentiment === null ||
        p.analysis.sentiment_score === null ||
        p.analysis.analyzed_at === null)
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Completed analysis requires results',
      });
  });
export type LmsReviewEvent = z.infer<typeof lmsReviewEventSchema>;
