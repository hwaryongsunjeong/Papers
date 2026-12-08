import { afterEach, expect, it, vi } from 'vitest';
import { submitComment } from './submitComment';
afterEach(() => vi.unstubAllGlobals());
it('POST 성공 후 목록 오류가 나도 입력은 먼저 비우고 POST를 다시 보내지 않는다', async () => {
  const accepted = vi.fn();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        id: 'saved',
        authorId: 'author',
        parentId: null,
        body: 'hello',
      }),
    )
    .mockImplementationOnce(() => {
      expect(accepted).toHaveBeenCalledTimes(1);
      return Promise.reject(new Error('offline'));
    });
  vi.stubGlobal('fetch', fetcher);
  expect(
    await submitComment(
      '/spaces/a/documents/b/comments',
      'csrf',
      'hello',
      null,
      accepted,
    ),
  ).toEqual({ refreshFailed: true });
  expect(fetcher.mock.calls.map(([, options]) => options.method)).toEqual([
    'POST',
    'GET',
  ]);
});
it('응답 불명인 POST는 입력을 성공 처리하거나 재전송하지 않는다', async () => {
  const fetcher = vi.fn().mockRejectedValue(new Error('offline'));
  const accepted = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  await expect(
    submitComment(
      '/spaces/a/documents/b/comments',
      'csrf',
      'hello',
      null,
      accepted,
    ),
  ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  expect(accepted).not.toHaveBeenCalled();
  expect(fetcher).toHaveBeenCalledTimes(1);
});
