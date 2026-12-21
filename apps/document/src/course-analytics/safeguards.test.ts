import { it, expect } from 'vitest';
import type { Sql } from '@papers/server';
import { CourseRun, readPages, memoryLimit } from './safeguards.js';
import { courseFixture } from './fixture.js';
import { computeCourses } from './compute.js';
import { periods } from '../dashboard/period.js';
import {
  courseLogSchema,
  courseAnalyticsSchema,
  isCourseAnalyticsStale,
} from '@papers/schemas';
const MB = 1024 * 1024;
function source(count: number) {
  const data = Array.from({ length: count }, (_, i) => ({ id: String(i + 1) }));
  return {
    execute: async (sql: string, params: string[]) => {
      const from = Number(params[0] ?? 0);
      expect(sql).toContain((from ? 'AND id>? ' : '') + 'ORDER BY id LIMIT ');
      return [data.slice(from, from + Number(sql.split(' LIMIT ')[1]))];
    },
  } as unknown as Sql;
}
it.each([0, 1, 2, 3, 4, 5])(
  'reads %i rows once across keyset boundaries',
  async (n) => {
    const run = new CourseRun({ pageSize: 2, sourceLimit: 5, rss: () => 0 });
    const ids: string[] = [];
    await readPages<{ id: string }>(
      source(n),
      run,
      'logs',
      'SELECT id FROM t WHERE 1=1',
      ['id'],
      (r) => ids.push(r.id),
    );
    expect(ids).toEqual(Array.from({ length: n }, (_, i) => String(i + 1)));
  },
);
it.each(['logs', 'details', 'reviews', 'references', 'completions'] as const)(
  'identifies the %s cap',
  async (key) => {
    const run = new CourseRun({ pageSize: 2, sourceLimit: 3, rss: () => 0 });
    await expect(
      readPages(
        source(4),
        run,
        key,
        'SELECT id FROM t WHERE 1=1',
        ['id'],
        () => {},
      ),
    ).rejects.toThrow('COURSE_SOURCE_LIMIT:' + key);
    expect(run.rows[key]).toBe(4);
  },
);
it('uses finite cgroup limits before configured fallback', () => {
  expect(memoryLimit(() => String(128 * MB), '999')).toBe(128);
  expect(
    memoryLimit((path) => (path.endsWith('.max') ? 'max' : String(256 * MB))),
  ).toBe(256);
  expect(memoryLimit(() => '9223372036854771712', '768')).toBe(768);
  expect(
    memoryLimit(() => {
      throw Error();
    }, 'invalid'),
  ).toBe(512);
});
it('guards above 80%, signals at 70%, 60 seconds and 250k, and redacts unknown errors', () => {
  let rss = 69 * MB;
  const run = new CourseRun({ limitMB: 100, rss: () => rss });
  run.rows.logs = 249999;
  run.check();
  expect(run.report('refreshed', 59999, 0)).not.toHaveProperty(
    'capacity_trigger',
  );
  rss = 70 * MB;
  run.check();
  expect(run.report('refreshed', 59999, 0)).toMatchObject({
    level: 'warn',
    capacity_trigger: ['rss'],
  });
  run.rows.logs++;
  rss = 80 * MB;
  run.check();
  expect(run.report('refreshed', 60000, 0)).toMatchObject({
    capacity_trigger: ['logs', 'duration', 'rss'],
  });
  rss++;
  expect(() => run.check()).toThrow('COURSE_MEMORY_GUARD');
  const result = run.report('failed', 10, 1, Error('private@example.org'));
  expect(result.error_code).toBe('DB_ERROR');
  expect(JSON.stringify(result)).not.toContain('private');
});
it('preserves fixture bytes for all periods with compact rows and an indexed detail map', () => {
  const f = courseFixture();
  const compact = {
    ...f,
    logs: f.logs.map((l) => courseLogSchema.parse(l)),
    details: new Map(f.details.map((d) => [d.log_id, d])),
  };
  const now = '2026-12-16T00:00:00.000Z';
  const id = '10000000-0000-4000-8000-000000000001';
  for (const period of periods(new Date(now), '2026-12-01', '2026-12-31')) {
    const old = computeCourses(f, period, id, now);
    expect(JSON.stringify(computeCourses(compact, period, id, now))).toBe(
      JSON.stringify(old),
    );
    expect(
      courseAnalyticsSchema
        .omit({ stale: true })
        .parse({ ...old[0], stale: true }),
    ).toEqual(old[0]);
  }
  expect(isCourseAnalyticsStale(now, Date.parse(now) + 1800000)).toBe(false);
  expect(isCourseAnalyticsStale(now, Date.parse(now) + 1800001)).toBe(true);
});
it('keeps the serialized learning payload stable for existing inbox hashes', async () => {
  const { lmsLearningEnvelopeSchema } = await import('@papers/schemas');
  const log = courseFixture().logs[0];
  const { payload } = lmsLearningEnvelopeSchema.parse({
    event_id: log.log_id,
    occurred_at: log.event_time,
    producer: 'lms_api',
    version: 1,
    type: 'lms.learning_log.recorded',
    payload: log,
  });
  expect(Object.keys(payload)).toEqual([
    'log_id',
    'event_time',
    'user_id',
    'content_id',
    'event_name',
    'progress_status',
    'score',
    'schema_version',
    'batch_id',
    'device_os',
    'content_type',
    'track_id',
    'received_at',
  ]);
  expect(courseLogSchema.safeParse({ ...log, score: 90 }).success).toBe(false);
});
