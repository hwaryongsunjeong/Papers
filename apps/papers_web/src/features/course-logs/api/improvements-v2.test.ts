import { afterEach, expect, it, vi } from 'vitest';
import type { AuthSession } from '@papers/schemas';
import {
  createImprovement,
  updateImprovement,
  removeImprovement,
  listImprovements,
} from './improvements-v2';
const id = '10000000-0000-4000-8000-000000000001';
const session = { csrf_token: 'x'.repeat(32) } as AuthSession;
const body = {
  action: '자막 수정',
  action_date: '2026-12-16',
  content_id: null,
  status: 'planned' as const,
};
const result = {
  ...body,
  id,
  track_id: 'real-track',
  author: { id, name: '직원' },
  version: 1,
  created_at: '2026-12-16T00:00:00Z',
  updated_at: '2026-12-16T00:00:00Z',
  editable: true,
};
afterEach(() => vi.unstubAllGlobals());
it('preserves a creation retry key and sends CSRF/version for updates and deletion', async () => {
  const fetch = vi
    .fn()
    .mockImplementation(async () => new Response(JSON.stringify(result)));
  vi.stubGlobal('fetch', fetch);
  await createImprovement('real-track', { ...body, request_id: id }, session);
  await createImprovement('real-track', { ...body, request_id: id }, session);
  expect(fetch.mock.calls[0][1].body).toBe(fetch.mock.calls[1][1].body);
  await updateImprovement('real-track', id, { ...body, version: 1 }, session);
  expect(fetch.mock.calls[2][1]).toMatchObject({
    method: 'PATCH',
    credentials: 'include',
    headers: { 'X-CSRF-Token': session.csrf_token },
  });
  fetch.mockResolvedValueOnce(new Response(null, { status: 204 }));
  await removeImprovement('real-track', id, 2, session);
  expect(JSON.parse(fetch.mock.calls[3][1].body)).toEqual({ version: 2 });
});
it('propagates failures and validates cursor response contracts', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 'VERSION_CONFLICT',
          message: '새로고침해 주세요.',
          trace_id: 'test',
        }),
        { status: 409 },
      ),
    ),
  );
  await expect(
    updateImprovement('real-track', id, { ...body, version: 1 }, session),
  ).rejects.toMatchObject({ status: 409, code: 'VERSION_CONFLICT' });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [{ ...result, version: 0 }],
          next_cursor: null,
        }),
      ),
    ),
  );
  await expect(listImprovements('real-track')).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
});
