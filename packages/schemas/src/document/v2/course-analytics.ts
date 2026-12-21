import { z } from 'zod';
import { lmsIdSchema } from '../../lms/v1/catalog';
import { learningPeriodKindSchema } from './learning';
const count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const percent = z.number().min(0).max(100).nullable();
export const courseAnalyticsQuerySchema = z.strictObject({
  period: learningPeriodKindSchema.default('d30'),
});
export type CourseAnalyticsQuery = z.infer<typeof courseAnalyticsQuerySchema>;
export const COURSE_ANALYTICS_STALE_AFTER_SECONDS = 1800;
export const isCourseAnalyticsStale = (refreshedAt: string, now: number) =>
  now - Date.parse(refreshedAt) > COURSE_ANALYTICS_STALE_AFTER_SECONDS * 1000;
const metadata = {
  stale: z.boolean().optional(),
  definition_version: z.literal(1),
  generation: z.uuid(),
  period: z.object({
    kind: learningPeriodKindSchema,
    from: z.iso.datetime(),
    to: z.iso.datetime(),
  }),
  refreshed_at: z.iso.datetime(),
};
export const courseAnalyticsSummarySchema = z.object({
  lifecycle: z.enum(['active', 'retired', 'removed']).optional(),
  track_id: lmsIdSchema,
  title: z.string(),
  category_id: lmsIdSchema,
  category_name: z.string(),
  difficulty: z.enum(['basic', 'intermediate', 'advanced']),
  cohort_learners: count,
  completed_learners: count,
  completion_rate: percent,
  active_learners: count,
  quiz_attempts: count,
  average_quiz_score: percent,
  reviews: count,
  average_rating: z.number().min(1).max(5).nullable(),
});
export const courseAnalyticsSchema = z.object({
  ...metadata,
  course: courseAnalyticsSummarySchema,
  category_benchmark: z.object({
    cohort_learners: count,
    completed_learners: count,
    completion_rate: percent,
  }),
  stages: z.array(
    z.object({
      content_id: lmsIdSchema,
      title: z.string(),
      content_type: z.enum(['video', 'quiz']),
      section_id: lmsIdSchema,
      position: count,
      reached_learners: count,
      completed_learners: count,
      remaining_learners: count,
    }),
  ),
  videos: z.array(
    z.object({
      content_id: lmsIdSchema,
      duration_sec: z.number().positive().nullable(),
      viewers: count,
      unfinished_viewers: count,
      located_unfinished_viewers: count,
      buckets: z
        .array(
          z.object({
            from_sec: count,
            to_sec: count,
            observed_viewers: count,
            unfinished_rate: percent,
            rewinds_per_viewer: z.number().nonnegative().nullable(),
            unfinished_learners: count,
            backward_seeks: count,
          }),
        )
        .max(10000),
    }),
  ),
  questions: z.array(
    z.object({
      content_id: lmsIdSchema,
      question_id: lmsIdSchema,
      prompt: z.string(),
      responses: count,
      correct_responses: count,
      correct_rate: percent,
      unanswered: count,
      choices: z.array(
        z.object({
          choice_index: count,
          text: z.string(),
          responses: count,
          incorrect_responses: count,
        }),
      ),
      unmapped_responses: count,
    }),
  ),
  reviews: z.object({
    rating_distribution: z
      .array(z.object({ rating: z.number().int().min(1).max(5), count }))
      .length(5),
    analysis: z.object({
      pending: count,
      failed: count,
      completed: count,
      positive: count,
      negative: count,
      neutral: count,
    }),
    aspects: z.array(
      z.object({
        aspect_key: z.string(),
        positive_reviews: count,
        negative_reviews: count,
      }),
    ),
  }),
  coverage: z.object({
    detail_expected: count,
    detail_received: count,
    missing_details: count,
    invalid_details: count,
    reviews_updated_after_cutoff: count,
  }),
});
export type CourseAnalytics = z.infer<typeof courseAnalyticsSchema>;
export const courseAnalyticsListSchema = z.object({
  ...metadata,
  items: z.array(
    courseAnalyticsSummarySchema.extend({
      review_analysis:
        courseAnalyticsSchema.shape.reviews.shape.analysis.optional(),
      rating_sum: count.optional(),
    }),
  ),
});
