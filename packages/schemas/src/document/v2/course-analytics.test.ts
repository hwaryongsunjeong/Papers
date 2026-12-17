import { it, expect } from 'vitest';
import {
  courseAnalyticsQuerySchema,
  courseAnalyticsSummarySchema,
} from './course-analytics';
it('defaults period and rejects unrecognized filters', () => {
  expect(courseAnalyticsQuerySchema.parse({})).toEqual({ period: 'd30' });
  expect(courseAnalyticsQuerySchema.safeParse({ period: 'all' }).success).toBe(
    false,
  );
  expect(courseAnalyticsQuerySchema.safeParse({ user_id: 'u1' }).success).toBe(
    false,
  );
});
it('keeps absent ratios null and rejects invalid counts and percentages', () => {
  const summary = {
    track_id: 't1',
    title: '강좌',
    category_id: 'c1',
    category_name: '수학',
    difficulty: 'basic',
    cohort_learners: 0,
    completed_learners: 0,
    completion_rate: null,
    active_learners: 0,
    quiz_attempts: 0,
    average_quiz_score: null,
    reviews: 0,
    average_rating: null,
  };
  expect(
    courseAnalyticsSummarySchema.parse(summary).completion_rate,
  ).toBeNull();
  expect(
    courseAnalyticsSummarySchema.safeParse({ ...summary, completion_rate: 101 })
      .success,
  ).toBe(false);
  expect(
    courseAnalyticsSummarySchema.safeParse({ ...summary, active_learners: -1 })
      .success,
  ).toBe(false);
});
