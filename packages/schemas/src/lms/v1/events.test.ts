import { it, expect } from 'vitest';
import { lmsLearningEnvelopeSchema } from './events';
const base = {
  event_id: '547fa819-e910-4985-b054-8e248cc8884c',
  type: 'lms.learning_detail.recorded',
  version: 1,
  occurred_at: '2026-12-16T01:00:00.000Z',
  producer: 'lms_api',
  payload: {
    log_id: '9cd972e5-2fdc-43ae-94c2-140a9ebd0029',
    playback: { position_sec: 12, prev_position_sec: null, playback_rate: 1 },
    answers: null,
  },
};
it('accepts additive fields but rejects unsupported event versions and producers', () => {
  expect(
    lmsLearningEnvelopeSchema.parse({ ...base, future: true }),
  ).not.toHaveProperty('future');
  for (const patch of [
    { version: 2 },
    { producer: 'unknown' },
    { type: 'unknown' },
  ])
    expect(
      lmsLearningEnvelopeSchema.safeParse({ ...base, ...patch }).success,
    ).toBe(false);
});
it('requires one detail kind and unique questions', () => {
  expect(
    lmsLearningEnvelopeSchema.safeParse({
      ...base,
      payload: { ...base.payload, playback: null },
    }).success,
  ).toBe(false);
  const answer = {
    question_id: 'q1',
    selected_choice_index: null,
    is_correct: false,
  };
  expect(
    lmsLearningEnvelopeSchema.safeParse({
      ...base,
      payload: { ...base.payload, playback: null, answers: [answer, answer] },
    }).success,
  ).toBe(false);
});
