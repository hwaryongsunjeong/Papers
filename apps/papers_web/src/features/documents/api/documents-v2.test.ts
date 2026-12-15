import { afterEach, expect, it, vi } from 'vitest';
import { authSessionSchema, documentSchema } from '@papers/schemas';
import {
  createDocumentV2,
  deleteDocumentV2,
  setDocumentStarV2,
  readDocumentV2,
  updateDocumentV2,
  listDocumentsV2,
  transitionDocumentV2,
} from './documents-v2';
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
const document = documentSchema.parse({
  id,
  department_key: 'service',
  kind: 'general',
  status: 'draft',
  title: '문서',
  priority: null,
  author: { id, name: '직원' },
  reviewer: null,
  updated_at: '2026-12-15T00:00:00.000Z',
  starred: false,
  editable: true,
  actions: ['request_review'],
  body: [],
  report_data: null,
  cc: [],
  template_id: null,
  created_at: '2026-12-15T00:00:00.000Z',
  confirmed_by: null,
  confirmed_at: null,
  rejection_reason: null,
  version: 1,
});
afterEach(() => vi.unstubAllGlobals());
it('validates writes and sends session CSRF and optimistic version', async () => {
  const fetch = vi
    .fn()
    .mockImplementation(() => Promise.resolve(Response.json(document)));
  vi.stubGlobal('fetch', fetch);
  expect(await createDocumentV2({ title: ' 문서 ' }, session)).toEqual(
    document,
  );
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ title: '문서' });
  expect(fetch.mock.calls[0][1].headers['X-CSRF-Token']).toBe(
    session.csrf_token,
  );
  await updateDocumentV2(id, { title: '수정', version: 1 }, session);
  expect(fetch.mock.calls[1][1].method).toBe('PATCH');
  expect(JSON.parse(fetch.mock.calls[1][1].body).version).toBe(1);
  expect(fetch.mock.calls[1][1].credentials).toBe('include');
});
it('rejects malformed detail and preserves conflict errors', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ id, title: 'old' }))
      .mockResolvedValueOnce(
        Response.json(
          {
            code: 'VERSION_CONFLICT',
            message: '최신 문서를 확인하세요.',
            trace_id: 'test-trace',
          },
          { status: 409 },
        ),
      ),
  );
  await expect(readDocumentV2(id)).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
  await expect(
    updateDocumentV2(id, { title: '수정', version: 1 }, session),
  ).rejects.toMatchObject({ code: 'VERSION_CONFLICT', status: 409 });
});
it('loads subsequent pages with the returned cursor and abort signal', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ items: [document], next_cursor: 'next/cursor' }),
    )
    .mockResolvedValueOnce(Response.json({ items: [], next_cursor: null }));
  vi.stubGlobal('fetch', fetch);
  expect(await listDocumentsV2(new AbortController().signal)).toHaveLength(1);
  expect(fetch.mock.calls[1][0]).toContain('cursor=next%2Fcursor');
});

it('posts workflow versions and trimmed reasons with CSRF, rejecting invalid reasons before fetch', async () => {
  const fetch = vi
    .fn()
    .mockImplementation(() => Promise.resolve(Response.json(document)));
  vi.stubGlobal('fetch', fetch);
  await transitionDocumentV2(id, 'request_review', { version: 1 }, session);
  await transitionDocumentV2(id, 'approve', { version: 2 }, session);
  await transitionDocumentV2(
    id,
    'reject',
    { version: 3, reason: ' 보완 필요 ' },
    session,
  );
  expect(fetch.mock.calls.map((call) => call[0].split('/').at(-1))).toEqual([
    'request-review',
    'approve',
    'reject',
  ]);
  expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({
    version: 3,
    reason: '보완 필요',
  });
  for (const [, options] of fetch.mock.calls) {
    expect(options.method).toBe('POST');
    expect(options.headers['X-CSRF-Token']).toBe(session.csrf_token);
  }
  await expect(
    transitionDocumentV2(id, 'reject', { version: 3, reason: ' ' }, session),
  ).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(3);
});

it('uses DELETE for document removal and idempotent PUT/DELETE for personal stars', async () => {
  const fetch = vi
    .fn()
    .mockImplementation(() =>
      Promise.resolve(new Response(null, { status: 204 })),
    );
  vi.stubGlobal('fetch', fetch);
  expect(await setDocumentStarV2(id, true, session)).toBeUndefined();
  await setDocumentStarV2(id, false, session);
  await deleteDocumentV2(id, session);
  expect(fetch.mock.calls.map((call) => call[1].method)).toEqual([
    'PUT',
    'DELETE',
    'DELETE',
  ]);
  expect(fetch.mock.calls[0][0]).toMatch(/\/star$/);
  expect(fetch.mock.calls[2][0]).toMatch(new RegExp('/documents/' + id + '$'));
  for (const [, options] of fetch.mock.calls) {
    expect(options.credentials).toBe('include');
    expect(options.headers['X-CSRF-Token']).toBe(session.csrf_token);
  }
});
