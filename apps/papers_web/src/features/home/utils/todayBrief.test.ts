import { expect, it } from 'vitest';
import { omokScheduleLine } from './todayBrief';

it('오목이는 오늘 일정 수를 알려 준다', () => {
  expect(omokScheduleLine(2)).toBe('오늘 일정이 2개 있어요');
});

it('오늘 일정이 없으면 없다고만 말한다(등록은 옆 버튼이 권한다)', () => {
  expect(omokScheduleLine(0)).toBe('오늘 등록된 일정이 없어요');
});

it('느낌표를 쓰지 않는다', () => {
  for (const n of [0, 1, 3]) expect(omokScheduleLine(n)).not.toContain('!');
});
