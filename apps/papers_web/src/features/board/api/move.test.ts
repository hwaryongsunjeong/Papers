import { describe, expect, it, vi, beforeEach } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api/client';
import { BoardMoveError, documentVersionOptions, moveDocument } from './move';
import type { MoveInput } from '../schemas/move';
vi.mock('@/lib/api/client', async (original) => ({
  ...(await original<typeof import('@/lib/api/client')>()),
  api: vi.fn(),
}));
const request = vi.mocked(api);
const input: MoveInput = {
  spaceId: 'space',
  id: 'doc',
  target: '검토대기',
  expectedVersion: 1,
  reviewer: 'lead',
  reason: '',
};
const client = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
beforeEach(() => vi.resetAllMocks());
describe('version-checked board transitions', () => {
  it('isolates users and always requests a fresh document snapshot', () => {
    expect(
      documentVersionOptions('alice', 'space', 'doc').queryKey,
    ).not.toEqual(documentVersionOptions('bob', 'space', 'doc').queryKey);
    expect(documentVersionOptions('alice', 'space', 'doc').staleTime).toBe(0);
  });
  it('does not replace the full document cache with a version projection', async () => {
    const cache = client();
    const fullKey = [
      'private',
      'alice',
      'document',
      '/spaces/space/documents/doc',
    ];
    const full = {
      version: 1,
      reviewerId: 'lead',
      title: '제목',
      body: '본문',
    };
    cache.setQueryData(fullKey, full);
    request
      .mockResolvedValueOnce({ version: 1, reviewerId: 'lead' })
      .mockResolvedValueOnce({});
    await moveDocument(cache, 'alice', input, 'csrf');
    expect(cache.getQueryData(fullKey)).toEqual(full);
    expect(request.mock.calls[0][2]).toHaveProperty('schema');
  });
  it('blocks both writes if the snapshot changed', async () => {
    request.mockResolvedValueOnce({ version: 2, reviewerId: 'lead' });
    await expect(
      moveDocument(client(), 'alice', input, 'csrf'),
    ).rejects.toMatchObject({ status: 409 });
    expect(request).toHaveBeenCalledTimes(1);
  });
  it('saves reviewer first and transitions with the returned version', async () => {
    request
      .mockResolvedValueOnce({ version: 1, reviewerId: null })
      .mockResolvedValueOnce({ version: 2, reviewerId: 'lead' })
      .mockResolvedValueOnce({});
    await moveDocument(client(), 'alice', input, 'csrf');
    expect(request.mock.calls[1]).toMatchObject([
      'document',
      '/spaces/space/documents/doc',
      {
        method: 'PATCH',
        csrf: 'csrf',
        body: { version: 1, reviewerId: 'lead' },
      },
    ]);
    expect(request.mock.calls[2]).toMatchObject([
      'document',
      '/spaces/space/documents/doc/review-request',
      { method: 'POST', csrf: 'csrf', body: { version: 2 } },
    ]);
  });
  it('preserves the saved version after partial success so a manual retry is possible', async () => {
    request
      .mockResolvedValueOnce({ version: 1, reviewerId: null })
      .mockResolvedValueOnce({ version: 2, reviewerId: 'lead' })
      .mockRejectedValueOnce(
        new ApiError(503, 'UNAVAILABLE', '잠시 후 다시 시도해 주세요.'),
      );
    const error = await moveDocument(client(), 'alice', input, 'csrf').catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(BoardMoveError);
    expect(error).toMatchObject({ savedVersion: 2, status: 503 });
    expect((error as Error).message).toContain('리뷰어 변경은 저장됐지만');
    request
      .mockResolvedValueOnce({ version: 2, reviewerId: 'lead' })
      .mockResolvedValueOnce({});
    await moveDocument(
      client(),
      'alice',
      { ...input, expectedVersion: 2 },
      'csrf',
    );
    expect(
      request.mock.calls.filter((call) => call[2]?.method === 'PATCH'),
    ).toHaveLength(1);
  });
  it('does not transition when reviewer persistence fails', async () => {
    request
      .mockResolvedValueOnce({ version: 1, reviewerId: null })
      .mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', '권한이 없어요.'));
    await expect(
      moveDocument(client(), 'alice', input, 'csrf'),
    ).rejects.toMatchObject({ status: 403, savedVersion: undefined });
    expect(request).toHaveBeenCalledTimes(2);
  });
  it('rejects blank rejection reasons before making any request', async () => {
    await expect(
      moveDocument(
        client(),
        'alice',
        { ...input, target: '반려', reason: '  ' },
        'csrf',
      ),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(request).not.toHaveBeenCalled();
  });
  it('approves without changing the reviewer', async () => {
    request
      .mockResolvedValueOnce({ version: 1, reviewerId: 'other' })
      .mockResolvedValueOnce({});
    await moveDocument(client(), 'alice', { ...input, target: '확정' }, 'csrf');
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1][1]).toBe(
      '/spaces/space/documents/doc/approve',
    );
  });
});
