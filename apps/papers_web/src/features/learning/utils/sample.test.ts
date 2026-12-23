import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { unpackSample } from './sample';
import { dateRange } from './live-range';
import { liveActivity } from './live-activity';

it('천재교육 원본의 유효 이벤트를 전부 집계하고 완료와 퀴즈 제출을 구분한다', () => {
  const data = unpackSample(
    JSON.parse(
      gunzipSync(
        readFileSync(
          new URL('../../../../data/learning-days.json.gz', import.meta.url),
        ),
      ).toString(),
    ),
  );
  const { from, to } = dateRange(data.start, data.end)!;
  const result = liveActivity(data.records, from, to, 'sample');
  expect([data.start, data.end]).toEqual(['2025-01-01', '2025-02-28']);
  expect(data.quality.map((q) => q.value)).toEqual([
    1250, 750, 1750, 750, 8772,
  ]);
  expect(result.totals).toMatchObject({
    logs: 87083,
    learners: 3002,
    quiz_attempts: 13071,
  });
  expect(result.total).toBe(11420);
  expect(result.done).toBe(1496);
  expect(result.tracks).toHaveLength(9);
  expect(result.eventsByDay.reduce((a, b) => a + b, 0)).toBe(87083);
  expect(result.average?.toFixed(1)).toBe('77.5');
});

it('같은 번호의 보관 자료와 LMS 학생을 구분하고 각 기록의 완료 조건을 지킨다', () => {
  const { from, to } = dateRange('2025-01-01', '2025-01-02')!;
  const quiz = {
    user_id: 'learner0001',
    track_id: 'math',
    content_id: 'C001',
    content_type: 'quiz' as const,
    event_time: from,
    event_name: 'quiz_submit' as const,
    progress_status: 100,
    score: 90,
    device_os: 'Web',
  };
  const result = liveActivity(
    [quiz, { ...quiz, user_id: 'archive:learner0001', count: 2, score: 60 }],
    from,
    to,
  );
  expect(result.totals).toMatchObject({
    logs: 3,
    learners: 2,
    quiz_attempts: 3,
  });
  expect(result.done).toBe(1);
  expect(result.average).toBe(70);
  expect(result.active).toEqual([2, 0]);
  expect(result.trackDays[0].days).toEqual([0, 0, 3, 0, 0, 0, 0]);
  expect(result.eventDays[0].days).toEqual(result.trackDays[0].days);
});
