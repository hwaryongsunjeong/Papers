import { expect, it } from 'vitest';
import { resolveStyles } from './resolve-styles';
it('하위 요소 선택자가 참조하는 자기 마커는 지우지 않는다', () => {
  expect(
    resolveStyles(
      'art',
      { art: '[&]:flex [&.art_h2]:text-lg' },
      new Set(['art']),
    ),
  ).toBe('art [&]:flex [&.art_h2]:text-lg');
});
it('선택자 의존이 없는 마커는 지우고 반복 유틸리티는 합친다', () => {
  expect(
    resolveStyles('card flex', { card: 'flex p-4' }, new Set(['card'])),
  ).toBe('flex p-4');
});
