import { expect, it } from 'vitest';
import {
  learningDashboardQuerySchema,
  learningDashboardResponseSchema,
  learningLogsQuerySchema,
} from './learning';
it('validates period, log bounds, pagination and rejects unknown filters', () => {
  expect(learningDashboardQuerySchema.parse({})).toEqual({ period: 'd30' });
  for (const q of [
    { period: 'd90' },
    { department: 'lab' },
    { user_id: 'unsafe/path' },
  ])
    expect(learningDashboardQuerySchema.safeParse(q).success).toBe(false);
  const q = { from: '2026-12-01T00:00:00Z', to: '2026-12-02T00:00:00Z' };
  expect(learningLogsQuerySchema.parse({ ...q, limit: '2' }).limit).toBe(2);
  for (const patch of [
    { to: q.from },
    { limit: '101' },
    { event_name: 'course_complete' },
    { from: '2026-12-01' },
    { cursor: '' },
  ])
    expect(learningLogsQuerySchema.safeParse({ ...q, ...patch }).success).toBe(
      false,
    );
});
it('distinguishes a valid empty snapshot from missing/invalid aggregates', () => {
  const data = {
    period: {
      kind: 'd7',
      from: '2026-12-01T00:00:00Z',
      to: '2026-12-08T00:00:00Z',
    },
    refreshed_at: '2026-12-08T00:00:00Z',
    totals: { logs: 0, learners: 0, video_views: 0, quiz_attempts: 0 },
    learners: [],
    tracks: [],
    last_event_at: null,
  };
  expect(learningDashboardResponseSchema.safeParse(data).success).toBe(true);
  expect(
    learningDashboardResponseSchema.safeParse({
      ...data,
      totals: { ...data.totals, logs: -1 },
    }).success,
  ).toBe(false);
  expect(
    learningDashboardResponseSchema.safeParse({ ...data, refreshed_at: null })
      .success,
  ).toBe(false);
});
