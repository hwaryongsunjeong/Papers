import { expect, it } from 'vitest';
import { queueHealth } from './monitor.js';

const job = {
  kind: 'lms_summary' as const,
  queued: 6,
  running: 1,
  retrying: 1,
  expired_leases: 0,
  oldest_due_seconds: 119,
};

it('reports both lanes when idle', () => {
  expect(queueHealth([]).map((s) => [s.lane, s.queued, s.delayed])).toEqual([
    ['course', 0, false],
    ['learning', 0, false],
  ]);
});

it('combines summary and parent capacity separately from model jobs', () => {
  const [course, learning] = queueHealth([
    job,
    { ...job, kind: 'lms_parent', queued: 4 },
    { ...job, kind: 'lms_course', oldest_due_seconds: 120 },
  ]);
  expect(course).toMatchObject({ full: false, delayed: true });
  expect(learning).toMatchObject({
    queued: 10,
    running: 2,
    retrying: 2,
    full: true,
    delayed: false,
  });
});

it('flags an expired claim even without queued work', () => {
  const [, learning] = queueHealth([
    {
      ...job,
      queued: 0,
      retrying: 0,
      expired_leases: 1,
      oldest_due_seconds: 0,
    },
  ]);
  expect(learning.delayed).toBe(true);
});
