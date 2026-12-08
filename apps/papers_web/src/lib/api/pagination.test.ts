import { expect, it, vi } from 'vitest';
import { followCursor, readAllPages, withParam } from './pagination';
it('100개 이후 후보도 cursor로 가져오고 기존 필터를 유지한다', async () => {
  const read = vi
    .fn()
    .mockResolvedValueOnce({
      items: Array.from({ length: 100 }, (_, i) => i),
      nextCursor: 'a+b',
    })
    .mockResolvedValueOnce({ items: [100], nextCursor: null });
  expect((await readAllPages('/members?spaceId=x', read)).items).toHaveLength(
    101,
  );
  expect(read).toHaveBeenLastCalledWith('/members?spaceId=x&cursor=a%2Bb');
});
it('반복 cursor를 무한 요청하지 않는다', async () => {
  const read = vi.fn().mockResolvedValue({ items: [], nextCursor: 'same' });
  await expect(readAllPages('/members', read)).rejects.toThrow('다음 페이지');
  expect(read).toHaveBeenCalledTimes(2);
});
it('followCursor는 받아 둔 첫 페이지부터 지정한 커서만 따라간다', async () => {
  const first = { items: [1], invites: ['a'], next: null, inviteNext: 'x' };
  const read = vi.fn().mockResolvedValueOnce({
    items: [],
    invites: ['b'],
    next: null,
    inviteNext: null,
  });
  const invites = await followCursor(first, {
    cursorOf: (page) => page.inviteNext,
    itemsOf: (page) => page.invites,
    read,
  });
  expect(invites).toEqual(['a', 'b']);
  expect(read).toHaveBeenCalledWith('x');
});
it('withParam은 기존 쿼리 뒤에 이어 붙이고 값을 인코딩한다', () => {
  expect(withParam('/a?limit=100', 'cursor', 'a+b')).toBe(
    '/a?limit=100&cursor=a%2Bb',
  );
  expect(withParam('/a', 'cursor', 'x')).toBe('/a?cursor=x');
});
