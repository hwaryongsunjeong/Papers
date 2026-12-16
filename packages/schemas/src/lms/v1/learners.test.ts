import { expect, it } from 'vitest';
import { lmsEnrollmentSchema, lmsLearnerSchema } from './learners';
const enrollment = {
  track_id: 'track1',
  enrolled_at: '2026-12-16T00:00:00.000Z',
  last_content_id: null,
  completed_content_ids: [],
  progress: 0,
  completed: false,
  completed_at: null,
};
it('rejects noninteger and out-of-range progress', () => {
  for (const progress of [-1, 101, 16.7])
    expect(
      lmsEnrollmentSchema.safeParse({ ...enrollment, progress }).success,
    ).toBe(false);
});
it('supports retained completion when curriculum grows', () => {
  expect(
    lmsEnrollmentSchema.parse({
      ...enrollment,
      progress: 83,
      completed: true,
      completed_at: '2026-12-16T00:00:00.000Z',
    }).completed,
  ).toBe(true);
});
it('strips uncontracted learner fields and requires boolean consent', () => {
  const learner = {
    user_id: 'learner01',
    name: '학습자 1',
    consent: { granted: true, updated_at: '2026-12-16T00:00:00.000Z' },
    guardian_email_masked: 'p*******1@example.com',
    guardian_email: 'private@example.com',
  };
  expect(lmsLearnerSchema.parse(learner)).not.toHaveProperty('guardian_email');
  expect(
    lmsLearnerSchema.safeParse({
      ...learner,
      consent: { ...learner.consent, granted: 1 },
    }).success,
  ).toBe(false);
});
