import { expect, it } from 'vitest';
import { eventInput } from './activity.js';
it('일정의 빈 제목·잘못된 시간·역전된 범위를 저장 전에 거부한다', () => {
  const event = {
    title: '검토 회의',
    startsAt: '2026-12-03T09:00:00Z',
    endsAt: '2026-12-03T10:00:00Z',
    kind: 'team',
  };
  expect(eventInput.parse(event).documentId).toBeNull();
  for (const invalid of [
    { title: '  ' },
    { startsAt: 'tomorrow' },
    { endsAt: '2026-12-03T08:59:00Z' },
    { kind: 'invalid' },
    { documentId: 'invalid' },
  ]) {
    expect(eventInput.safeParse({ ...event, ...invalid }).success).toBe(false);
  }
});
