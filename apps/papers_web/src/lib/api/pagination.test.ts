import { expect, it, vi } from 'vitest';
import { readAllPages } from './pagination';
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
