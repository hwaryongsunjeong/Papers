import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { privateQueryOptions } from './query-options';
import { apiKey } from './query-client';

afterEach(() => vi.unstubAllGlobals());

it('사용자별로 격리된 키를 쓰고 스키마로 검증한다', async () => {
  const schema = z.object({ items: z.array(z.string()) });
  const options = privateQueryOptions({
    userId: 'u1',
    service: 'identity',
    path: '/companies/c1/members',
    schema,
  });
  expect(options.queryKey).toEqual(
    apiKey('u1', 'identity', '/companies/c1/members'),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ items: ['a'] })),
  );
  const queryFn = options.queryFn as (context: {
    signal: AbortSignal;
  }) => Promise<unknown>;
  await expect(
    queryFn({ signal: new AbortController().signal }),
  ).resolves.toEqual({ items: ['a'] });
});
