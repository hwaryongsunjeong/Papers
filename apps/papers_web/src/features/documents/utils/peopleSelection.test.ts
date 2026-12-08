import { expect, it } from 'vitest';
import { referenceLimit, selectAll, togglePerson } from './peopleSelection';

const ids = Array.from({ length: 130 }, (_, i) => 'p' + i);

it('참조자는 저장 가능한 100명까지만 전체 선택한다', () => {
  expect(referenceLimit).toBe(100);
  expect(selectAll([], ids, referenceLimit)).toEqual(ids.slice(0, 100));
});

it('전체 추가는 이미 지정한 참조자를 빼지 않고 남은 자리만 채운다', () => {
  const result = selectAll(['p120', 'p5'], ids, referenceLimit);
  expect(result).toHaveLength(100);
  expect(result.slice(0, 2)).toEqual(['p120', 'p5']);
  expect(new Set(result).size).toBe(100);
});

it('상한에 닿으면 더 추가하지 않지만 해제는 할 수 있다', () => {
  const full = ids.slice(0, 100);
  expect(togglePerson(full, 'p120', referenceLimit)).toBe(full);
  expect(togglePerson(full, 'p0', referenceLimit)).toEqual(full.slice(1));
});

it('리뷰어는 새로 고른 한 명으로 바뀐다', () => {
  expect(togglePerson(['p1'], 'p2', 1)).toEqual(['p2']);
});
