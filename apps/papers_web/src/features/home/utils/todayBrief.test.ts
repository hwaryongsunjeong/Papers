import { expect, it } from 'vitest';
import { omokScheduleLine } from './todayBrief';

it('오목이는 오늘 일정 수를 알려 준다', () => {
  expect(omokScheduleLine(2)).toBe('오늘은 일정이 2개 있어요!');
});

it('오늘 일정이 없으면 등록을 권한다', () => {
  expect(omokScheduleLine(0)).toBe(
    '오늘은 등록된 일정이 없어요. 계획이 생기면 알려 주세요!',
  );
});
