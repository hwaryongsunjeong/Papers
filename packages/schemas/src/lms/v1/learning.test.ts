import { it, expect } from 'vitest';
import { lmsEventSchema, lmsQuizSubmitSchema } from './learning';
const base = {
  log_id: '8598e546-c481-4b2c-b4f6-251c8e087c24',
  event_time: '2026-12-16T00:00:00.000Z',
  user_id: 'learner01',
  content_id: 'quiz1',
  device_os: 'Other',
};
it('rejects client grades, duplicate contract fields and invalid playback values', () => {
  expect(
    lmsQuizSubmitSchema.safeParse({
      ...base,
      answers: [{ question_id: 'q1', choice_index: 0 }],
      score: 100,
    }).success,
  ).toBe(false);
  expect(
    lmsEventSchema.safeParse({ ...base, event_name: 'quiz_submit' }).success,
  ).toBe(false);
  for (const field of [
    { position_sec: -1 },
    { playback_rate: 3 },
    { watched_sec: Infinity },
    { event_time: 'yesterday' },
  ])
    expect(
      lmsEventSchema.safeParse({ ...base, event_name: 'video_start', ...field })
        .success,
    ).toBe(false);
  expect(
    lmsEventSchema.parse({
      ...base,
      event_name: 'video_rate_change',
      playback_rate: 1.5,
    }).playback_rate,
  ).toBe(1.5);
});
