import { QueryClient, InfiniteQueryObserver } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import {
  learningDashboardV2Options,
  learningLogsV2Options,
} from './dashboard-v2';
import { todayRange } from '../utils/live-format';

const period = {
  from: '2026-12-09T15:00:00.000Z',
  to: '2026-12-16T15:00:00.000Z',
};
const dashboard = {
  period: { kind: 'd7', ...period },
  refreshed_at: '2026-12-17T02:39:58.908Z',
  totals: { logs: 2, learners: 1, video_views: 1, quiz_attempts: 0 },
  learners: [
    {
      user_id: 'learner01',
      name: '학습자',
      consent_granted: false,
      events: 2,
      video_views: 1,
      quiz_attempts: 0,
      average_score: null,
      progress: [],
    },
  ],
  tracks: [],
  last_event_at: null,
};
afterEach(() => vi.unstubAllGlobals());
it('uses authenticated v2 requests and validates the shared response, preserving unknown scores', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json(dashboard));
  vi.stubGlobal('fetch', fetch);
  const client = new QueryClient();
  const data = await client.fetchQuery(
    learningDashboardV2Options('staff1', {
      period: 'd7',
      user_id: 'learner01',
    }),
  );
  expect(data.totals).toEqual(dashboard.totals);
  expect(data.learners[0].average_score).toBeNull();
  expect(fetch.mock.calls[0][0]).toContain(
    '/v2/dashboards/learning?period=d7&user_id=learner01',
  );
  expect(fetch.mock.calls[0][1]).toMatchObject({
    credentials: 'include',
    cache: 'no-store',
  });
  client.clear();
});
it.each([
  [200, { totals: { logs: 2 } }, 'INVALID_RESPONSE'],
  [
    403,
    { code: 'FORBIDDEN', message: 'forbidden', trace_id: 'test' },
    'FORBIDDEN',
  ],
  [
    503,
    {
      code: 'LEARNING_AGGREGATE_NOT_READY',
      message: 'pending',
      trace_id: 'test',
    },
    'LEARNING_AGGREGATE_NOT_READY',
  ],
])(
  'does not replace invalid or failed responses with preview data (%s)',
  async (status, body, code) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json(body, { status })),
    );
    const client = new QueryClient();
    await expect(
      client.fetchQuery(learningDashboardV2Options('staff1', { period: 'd7' })),
    ).rejects.toMatchObject({ code });
    expect(
      client.getQueryData(
        learningDashboardV2Options('staff1', { period: 'd7' }).queryKey,
      ),
    ).toBeUndefined();
    client.clear();
  },
);
it('isolates staff identity, periods and filters in cache keys', () => {
  const keys = [
    learningDashboardV2Options('a', { period: 'd7' }).queryKey,
    learningDashboardV2Options('b', { period: 'd7' }).queryKey,
    learningDashboardV2Options('a', { period: 'd30' }).queryKey,
    learningDashboardV2Options('a', { period: 'd7', user_id: 'learner01' })
      .queryKey,
    learningLogsV2Options('a', { ...period, limit: 50 }).queryKey,
    learningLogsV2Options('a', {
      ...period,
      limit: 50,
      event_name: 'quiz_submit',
    }).queryKey,
  ];
  expect(new Set(keys.map((key) => JSON.stringify(key))).size).toBe(
    keys.length,
  );
  expect(keys.every((key) => key[0] === 'private')).toBe(true);
});
it('uses the opaque next cursor and retains the selected log filters across pages', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ items: [], next_cursor: 'next/a+b=' }),
    )
    .mockResolvedValueOnce(Response.json({ items: [], next_cursor: null }));
  vi.stubGlobal('fetch', fetch);
  const client = new QueryClient();
  const observer = new InfiniteQueryObserver(
    client,
    learningLogsV2Options('staff1', {
      ...period,
      user_id: 'learner01',
      event_name: 'video_start',
      limit: 50,
    }),
  );
  await observer.refetch();
  await observer.fetchNextPage();
  const url = new URL(fetch.mock.calls[1][0], 'http://localhost');
  expect(url.searchParams.get('cursor')).toBe('next/a+b=');
  expect(url.searchParams.get('user_id')).toBe('learner01');
  expect(url.searchParams.get('event_name')).toBe('video_start');
  expect(observer.getCurrentResult().hasNextPage).toBe(false);
  observer.destroy();
  client.clear();
});
it('uses KST midnight for today regardless of the workstation timezone', () => {
  expect(todayRange(new Date('2026-12-16T16:30:00.000Z'))).toEqual({
    from: '2026-12-16T15:00:00.000Z',
    to: '2026-12-16T16:30:00.000Z',
  });
});
