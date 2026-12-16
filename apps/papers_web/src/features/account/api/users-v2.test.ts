import { afterEach, expect, it, vi } from 'vitest';
import type { AuthSession } from '@papers/schemas';
import { createUserV2, resetPasswordV2, updateUserV2 } from './users-v2';
const session: AuthSession = {
  user: {
    id: 'fe1d9080-4b4d-47ea-a38b-cea6a038f628',
    login_id: 'admin@example.com',
    name: '관리자',
    role: 'ADMIN',
    department_key: null,
    is_active: true,
    must_change_password: false,
    created_at: '2026-12-15T00:00:00.000Z',
    version: 1,
  },
  csrf_token: 'a'.repeat(43),
};
afterEach(() => vi.unstubAllGlobals());
it('sends explicit CSRF and idempotency headers and accepts a replay without a password', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(Response.json({ temporary_password: null }));
  vi.stubGlobal('fetch', fetch);
  expect(await resetPasswordV2(session.user.id, session, 'retry-key')).toEqual({
    temporary_password: null,
  });
  expect(fetch.mock.calls[0][1]).toMatchObject({
    method: 'POST',
    credentials: 'include',
    headers: {
      'X-CSRF-Token': session.csrf_token,
      'Idempotency-Key': 'retry-key',
    },
  });
  expect(fetch).toHaveBeenCalledTimes(1);
});
it('maps duplicate account errors and normalizes the shared create payload', async () => {
  const fetch = vi.fn().mockResolvedValue(
    Response.json(
      {
        code: 'LOGIN_ID_TAKEN',
        message: '이미 사용 중인 이메일입니다.',
        trace_id: 'trace',
      },
      { status: 409 },
    ),
  );
  vi.stubGlobal('fetch', fetch);
  await expect(
    createUserV2(
      {
        name: ' 직원 ',
        login_id: ' STAFF@EXAMPLE.COM ',
        role: 'STAFF',
        department_key: 'service',
      },
      session,
      'create-key',
    ),
  ).rejects.toMatchObject({ status: 409, code: 'LOGIN_ID_TAKEN' });
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({
    name: '직원',
    login_id: 'staff@example.com',
  });
});

it('uses PATCH with a version and preserves stale-write errors for the dialog', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      Response.json(
        {
          code: 'VERSION_CONFLICT',
          message: '다시 불러와 주세요.',
          trace_id: 'trace',
        },
        { status: 409 },
      ),
    );
  vi.stubGlobal('fetch', fetch);
  await expect(
    updateUserV2(session.user.id, { name: '변경', version: 4 }, session),
  ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
  expect(fetch.mock.calls[0][1].method).toBe('PATCH');
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    name: '변경',
    version: 4,
  });
  expect(fetch.mock.calls[0][1].headers['X-CSRF-Token']).toBe(
    session.csrf_token,
  );
});
