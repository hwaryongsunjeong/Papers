import { afterEach, expect, it, vi } from 'vitest';
import { authSessionSchema } from '@papers/schemas';
import {
  readDocumentHistoryV2,
  readDocumentCommentsV2,
  readNotificationsV2,
  markNotificationReadV2,
} from './feeds-v2';
const id = 'fe1d9080-4b4d-47ea-a38b-cea6a038f628';
const session = authSessionSchema.parse({
  user: {
    id,
    login_id: 'staff@example.com',
    name: '직원',
    role: 'STAFF',
    department_key: 'service',
    is_active: true,
    must_change_password: false,
    created_at: '2026-12-15T00:00:00.000Z',
    version: 1,
  },
  csrf_token: 'a'.repeat(43),
});
afterEach(() => vi.unstubAllGlobals());
it('uses separate history/comment routes with encoded cursor pagination', async () => {
  const fetch = vi
    .fn()
    .mockImplementation(() =>
      Promise.resolve(Response.json({ items: [], next_cursor: null })),
    );
  vi.stubGlobal('fetch', fetch);
  await readDocumentHistoryV2(id, 'next/cursor');
  await readDocumentCommentsV2(id, null);
  expect(fetch.mock.calls[0][0]).toContain(
    '/history?limit=20&cursor=next%2Fcursor',
  );
  expect(fetch.mock.calls[1][0]).toContain('/comments?limit=20');
  expect(fetch.mock.calls[0][1].credentials).toBe('include');
});
it('requires server unread counts and exposes failed reads rather than fake empty lists', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ items: [], next_cursor: null, unread_count: 3 }),
    )
    .mockResolvedValueOnce(Response.json({ items: [] }))
    .mockResolvedValueOnce(
      Response.json(
        { code: 'FORBIDDEN', message: '권한 없음', trace_id: 'test' },
        { status: 403 },
      ),
    );
  vi.stubGlobal('fetch', fetch);
  expect((await readNotificationsV2(true, null)).unread_count).toBe(3);
  expect(fetch.mock.calls[0][0]).toContain('&unread=true');
  await expect(readNotificationsV2(false, null)).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
  await expect(readDocumentCommentsV2(id, null)).rejects.toMatchObject({
    status: 403,
  });
});
it('marks individual/all notifications with POST and session CSRF and handles 204', async () => {
  const fetch = vi
    .fn()
    .mockImplementation(() =>
      Promise.resolve(new Response(null, { status: 204 })),
    );
  vi.stubGlobal('fetch', fetch);
  expect(
    await markNotificationReadV2('9007199254740993', session),
  ).toBeUndefined();
  await markNotificationReadV2(null, session);
  expect(fetch.mock.calls[0][0]).toMatch(
    /notifications\/9007199254740993\/read$/,
  );
  expect(fetch.mock.calls[1][0]).toMatch(/notifications\/read-all$/);
  for (const [, options] of fetch.mock.calls) {
    expect(options.method).toBe('POST');
    expect(options.headers['X-CSRF-Token']).toBe(session.csrf_token);
  }
});
