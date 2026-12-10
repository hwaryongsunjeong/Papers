import { expect, it } from 'vitest';
import { openLetter } from './openLetter';

const a = { id: 'a', companyId: 'c', company: 'A', expiresAt: '' };
const b = { ...a, id: 'b', company: 'B' };

it('보지 않은 첫 초대를 자동으로 연다', () => {
  expect(openLetter([a, b], { picked: null, seen: ['a'], hold: false })).toBe(
    b,
  );
  expect(
    openLetter([a], { picked: null, seen: ['a'], hold: false }),
  ).toBeNull();
});

it('열어 둔 편지는 최신 목록의 초대를 따른다', () => {
  const fresh = { ...a, company: '새 이름' };
  expect(openLetter([fresh], { picked: a, seen: ['a'], hold: false })).toBe(
    fresh,
  );
});

it('취소되어 목록에서 사라진 편지는 닫고 다른 편지를 대신 열지 않는다', () => {
  expect(openLetter([b], { picked: a, seen: [], hold: false })).toBeNull();
});

it('수락 요청 중이거나 수락한 편지는 목록에서 빠져도 유지한다', () => {
  expect(openLetter([], { picked: a, seen: [], hold: true })).toBe(a);
});
