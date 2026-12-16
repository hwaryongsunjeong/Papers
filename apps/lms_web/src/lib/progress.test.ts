import { expect, it } from 'vitest';
import { decodeProgress } from './progress';
it('ignores corrupt and invalid preview storage', () => {
  for (const raw of [
    'not JSON',
    'null',
    '[]',
    '{"course":"bad"}',
    '{"course":[1]}',
  ])
    expect(decodeProgress(raw)).toEqual({});
  expect(decodeProgress('{"course":["video-1"]}')).toEqual({
    course: ['video-1'],
  });
});
