import { it, expect } from 'vitest';
import {
  lmsReviewWriteSchema,
  lmsReviewSchema,
  lmsReviewQuerySchema,
  lmsReviewEventSchema,
} from './reviews';
import { lmsEventEnvelopeSchema } from './events';
const request = {
  rating: 5,
  text: ' 좋은 수업 ',
  request_id: '11111111-1111-4111-8111-111111111111',
  expected_version: 0,
};
it('enforces integer stars, bounded nonblank text and forbids forged completion/analysis', () => {
  expect(lmsReviewWriteSchema.parse(request).text).toBe('좋은 수업');
  for (const patch of [
    { rating: 0 },
    { rating: 6 },
    { rating: 1.5 },
    { text: '  ' },
    { text: 'x'.repeat(2001) },
    { expected_version: -1 },
    { completed_at_review: true },
    { analysis: { status: 'completed' } },
  ])
    expect(
      lmsReviewWriteSchema.safeParse({ ...request, ...patch }).success,
    ).toBe(false);
});
it('validates pagination and supported sort', () => {
  expect(lmsReviewQuerySchema.parse({})).toEqual({
    sort: 'created_at:desc',
    limit: 20,
  });
  for (const q of [
    { limit: '0' },
    { limit: '101' },
    { sort: 'text:desc' },
    { limit: 'abc' },
  ])
    expect(lmsReviewQuerySchema.safeParse(q).success).toBe(false);
});
const review = {
  review_id: request.request_id,
  user_id: 'learner01',
  track_id: 'integer-m1',
  learner_name: '학습자 1',
  rating: 5,
  text: '추천',
  completed_at_review: false,
  version: 1,
  created_at: '2026-12-16T00:00:00.000Z',
  updated_at: '2026-12-16T00:00:00.000Z',
};
it('public review strips private and analysis fields', () => {
  const r = lmsReviewSchema.parse({
    ...review,
    guardian_email: 'private@example.com',
    analysis: { status: 'completed' },
  });
  expect(r).not.toHaveProperty('guardian_email');
  expect(r).not.toHaveProperty('analysis');
});
it('supports review snapshots and rejects premature analysis results', () => {
  const payload = {
    ...review,
    source_version: 1,
    source_created_at: review.created_at,
    source_updated_at: review.updated_at,
    analysis: {
      status: 'pending',
      sentiment: null,
      sentiment_score: null,
      model_name: null,
      model_version: null,
      analyzed_at: null,
    },
    mentions: [],
  };
  const e = {
    event_id: request.request_id,
    type: 'lms.review.changed',
    version: 1,
    occurred_at: review.created_at,
    producer: 'lms_api',
    payload,
  };
  expect(lmsEventEnvelopeSchema.parse(e).payload).not.toHaveProperty(
    'learner_name',
  );
  expect(
    lmsReviewEventSchema.safeParse({
      ...payload,
      analysis: { ...payload.analysis, sentiment: 'positive' },
    }).success,
  ).toBe(false);
  expect(lmsEventEnvelopeSchema.safeParse({ ...e, version: 2 }).success).toBe(
    false,
  );
});
