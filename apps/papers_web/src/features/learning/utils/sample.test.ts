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
