import { afterEach, expect, it, vi } from 'vitest';
import {
  createQueryClient,
  readApi,
  clearPrivateQueries,
  invalidateSpace,
} from './query-client';
afterEach(() => vi.unstubAllGlobals());
it('같은 사용자·URL 동시 조회를 하나의 HTTP 요청으로 공유한다', async () => {
  const fetcher = vi.fn(async () => Response.json({ items: [1] }));
  vi.stubGlobal('fetch', fetcher);
  const client = createQueryClient();
  const [a, b] = await Promise.all([
    readApi(client, 'alice', 'document', '/spaces/a/templates'),
    readApi(client, 'alice', 'document', '/spaces/a/templates'),
  ]);
  expect(a).toEqual(b);
  expect(fetcher).toHaveBeenCalledTimes(1);
  client.clear();
});
it('사용자·공간·검색 커서가 다른 요청은 캐시를 공유하지 않는다', async () => {
  const fetcher = vi.fn(async (url) => Response.json({ url }));
  vi.stubGlobal('fetch', fetcher);
  const client = createQueryClient();
  for (const [user, path] of [
    ['alice', '/spaces/a/templates'],
    ['bob', '/spaces/a/templates'],
    ['alice', '/spaces/b/templates'],
    ['alice', '/spaces/a/templates?cursor=2'],
  ])
    await readApi(client, user, 'document', path);
  expect(fetcher).toHaveBeenCalledTimes(4);
  client.clear();
});
it('저장 후 해당 공간 캐시만 무효화하고 다음 조회에서 갱신한다', async () => {
  const fetcher = vi.fn(async () =>
    Response.json({ version: fetcher.mock.calls.length }),
  );
  vi.stubGlobal('fetch', fetcher);
  const client = createQueryClient();
  await readApi(client, 'alice', 'document', '/spaces/a/templates');
  await readApi(client, 'alice', 'document', '/spaces/b/templates');
  await invalidateSpace(client, 'alice', 'a');
  await readApi(client, 'alice', 'document', '/spaces/b/templates');
  await readApi(client, 'alice', 'document', '/spaces/a/templates');
  expect(fetcher).toHaveBeenCalledTimes(3);
  client.clear();
});
it('세션 전환에서 진행 중인 요청을 취소하고 개인 캐시를 제거한다', async () => {
  let aborted = false;
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_url, { signal }) =>
        new Promise((_resolve, reject) =>
          signal.addEventListener('abort', () => {
            aborted = true;
            reject(signal.reason);
          }),
        ),
    ),
  );
  const client = createQueryClient();
  const pending = readApi(
    client,
    'alice',
    'document',
    '/spaces/a/templates',
  ).catch(() => null);
  await clearPrivateQueries(client);
  await pending;
  expect(aborted).toBe(true);
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  client.clear();
});
it('권한 오류는 자동 재시도하지 않는다', async () => {
  const fetcher = vi.fn(async () =>
    Response.json({ code: 'FORBIDDEN' }, { status: 403 }),
  );
  vi.stubGlobal('fetch', fetcher);
  const client = createQueryClient();
  await expect(
    readApi(client, 'alice', 'document', '/spaces/a/templates'),
  ).rejects.toMatchObject({ status: 403 });
  expect(fetcher).toHaveBeenCalledTimes(1);
  client.clear();
});

it('삭제한 공간의 캐시만 제거하고 다른 공간과 사용자 데이터는 유지한다', async () => {
  const { removeSpaceQueries } = await import('./query-client');
  const client = createQueryClient();
  client.setQueryData(['private', 'alice', 'identity', '/spaces/a/settings'], {
    name: 'old',
  });
  client.setQueryData(['private', 'alice', 'document', '/spaces/a/documents'], {
    items: [1],
  });
  client.setQueryData(
    ['private', 'alice', 'identity', '/companies/c/members?spaceId=a'],
    { items: [1] },
  );
  client.setQueryData(['private', 'alice', 'document', '/spaces/b/documents'], {
    items: [2],
  });
  client.setQueryData(['private', 'bob', 'document', '/spaces/a/documents'], {
    items: [3],
  });
  await removeSpaceQueries(client, 'alice', 'a');
  expect(
    client
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey),
  ).toEqual([
    ['private', 'alice', 'document', '/spaces/b/documents'],
    ['private', 'bob', 'document', '/spaces/a/documents'],
  ]);
  client.clear();
});

it('공간 집계 캐시도 갱신·제거하되 접두사가 같은 다른 공간은 보존한다', async () => {
  const { removeSpaceQueries } = await import('./query-client');
  const client = createQueryClient();
  const own = ['private', 'alice', 'workspace-context', 'a', '', 'lead', 1];
  const other = [
    'private',
    'alice',
    'identity',
    '/companies/c/members?spaceId=ab',
  ];
  client.setQueryData(own, { docs: [1] });
  client.setQueryData(other, { items: [2] });
  await invalidateSpace(client, 'alice', 'a');
  expect(client.getQueryState(own)?.isInvalidated).toBe(true);
  expect(client.getQueryState(other)?.isInvalidated).toBe(false);
  await removeSpaceQueries(client, 'alice', 'a');
  expect(client.getQueryData(own)).toBeUndefined();
  expect(client.getQueryData(other)).toEqual({ items: [2] });
  client.clear();
});
