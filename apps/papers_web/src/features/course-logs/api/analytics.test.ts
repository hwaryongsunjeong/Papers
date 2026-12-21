import { QueryClient } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { courseListOptions, courseOptions } from './analytics';
afterEach(() => vi.unstubAllGlobals());
it('isolates staff caches, calls authenticated course endpoints and rejects invalid aggregates', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>(async () =>
    Response.json({ items: [] }),
  );
  vi.stubGlobal('fetch', fetch);
  const client = new QueryClient();
  expect(courseListOptions('staff1').queryKey).not.toEqual(
    courseListOptions('staff2').queryKey,
  );
  await expect(
    client.fetchQuery(courseListOptions('staff1')),
  ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  await expect(
    client.fetchQuery(courseOptions('staff1', 'math')),
  ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  expect(fetch.mock.calls[0][0]).toContain('/v2/dashboards/courses?period=d30');
  expect(fetch.mock.calls[1][0]).toContain(
    '/v2/dashboards/courses/math?period=d30',
  );
  expect(fetch.mock.calls[1][1]).toMatchObject({
    credentials: 'include',
    cache: 'no-store',
  });
  client.clear();
});
