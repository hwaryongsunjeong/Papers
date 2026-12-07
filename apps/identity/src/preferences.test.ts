import { expect, it } from 'vitest';
import { filterPreferences, preferenceFields } from './preferences.js';
it('권한이 사라진 공간 참조는 조회와 부분 저장에서 제거하며 버전을 보존한다', () => {
  const value = {
    version: 4,
    compact: true,
    pinnedSpaces: ['allowed', 'revoked'],
    favorites: [{ spaceId: 'revoked', id: 'a', kind: 'templates' as const }],
    recent: [{ spaceId: 'allowed', id: 'b', kind: 'blocks' as const }],
  };
  const filtered = filterPreferences(value, new Set(['allowed']));
  expect(filtered).toEqual({
    version: 4,
    compact: true,
    pinnedSpaces: ['allowed'],
    favorites: [],
    recent: value.recent,
  });
  expect(value.pinnedSpaces).toHaveLength(2);
});
it('잘못된 선호 참조와 과도한 입력을 거부한다', () => {
  const base = { compact: false, pinnedSpaces: [], favorites: [], recent: [] };
  expect(preferenceFields.safeParse(base).success).toBe(true);
  expect(
    preferenceFields.safeParse({
      ...base,
      favorites: [{ id: 'bad', spaceId: 'bad', kind: 'documents' }],
    }).success,
  ).toBe(false);
  expect(
    preferenceFields.safeParse({
      ...base,
      pinnedSpaces: Array(101).fill('d6b644b8-79a6-4af0-8f1c-c9dddb47f509'),
    }).success,
  ).toBe(false);
});
