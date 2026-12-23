import { liveActivity } from './live-activity';
import { expect, it } from 'vitest';
import type { LearningLogRecord } from '@papers/schemas';
import { dateRange, presetRange, summarizeLogs } from './live-range';

it('한국 시간으로 종료일을 포함하고 잘못된 날짜와 역순을 거절한다', () => {
  expect(dateRange('2026-12-31', '2026-12-31')).toEqual({
    from: '2026-12-30T15:00:00.000Z',
    to: '2026-12-31T15:00:00.000Z',
  });
  expect(dateRange('2026-02-29', '2026-03-01')).toBeNull();
  expect(dateRange('2026-03-02', '2026-03-01')).toBeNull();
  expect(dateRange('', '2026-03-01')).toBeNull();
});

it('영상은 학습자별 콘텐츠를 한 번만 세고 0점과 미채점을 구분한다', () => {
  const row = {
    event_time: '2026-12-19T15:00:00.000Z',
    content_id: 'v1',
    track_id: 't1',
    user_id: 'u1',
    event_name: 'video_start',
    device_os: 'Other',
    score: null,
  } as LearningLogRecord;
  const result = summarizeLogs([
    row,
    row,
    { ...row, user_id: 'u2' },
    { ...row, event_name: 'quiz_submit', score: 0 },
    { ...row, event_name: 'quiz_submit', score: null },
    { ...row, event_name: 'quiz_submit', score: 80, user_id: 'u2' },
  ]);
  expect(result.totals).toEqual({
    logs: 6,
    learners: 2,
    video_views: 2,
    quiz_attempts: 3,
  });
  expect(result.average).toBe(40);
  expect(result.days[0]).toMatchObject({
    date: '2026-12-20',
    count: 6,
    learners: 2,
  });
  expect(summarizeLogs([]).average).toBeNull();
});

it('한국 시간 오늘 0시까지의 지난 7일과 30일을 조회한다', () => {
  expect(presetRange('2026-12-23', 'd7')).toEqual(
    dateRange('2026-12-16', '2026-12-22'),
  );
  expect(presetRange('2026-12-23', 'd30')).toEqual(
    dateRange('2026-11-23', '2026-12-22'),
  );
});

it('완료 로그가 먼저 와도 첫 관측 주에 한 번만 완료로 집계한다', () => {
  const { from, to } = dateRange('2026-12-01', '2026-12-10')!;
  const row = {
    event_time: from,
    user_id: 'u1',
    track_id: 't1',
    content_id: 'v1',
    content_type: 'video',
    event_name: 'video_start',
    progress_status: 0,
    score: null,
    device_os: 'Other',
  } as LearningLogRecord;
  const done = {
    ...row,
    event_time: '2026-12-09T00:00:00Z',
    event_name: 'video_complete' as const,
    progress_status: 90,
  };
  const result = liveActivity(
    [done, done, row, { ...row, user_id: 'u2', progress_status: 85 }],
    from,
    to,
  );
  expect(result.starts).toEqual([2, 0]);
  expect(result.finishes).toEqual([1, 0]);
  expect(result.active[0]).toBe(2);
  expect(result.near).toMatchObject([{ learner: 'u2', progress: 85 }]);
});
