import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { authSessionSchema } from '@papers/schemas';
import {
  changePasswordV2,
  IdentityApiError,
  loginV2,
  logoutV2,
  readSessionV2,
} from './identity-v2';
import {
  identitySessionKey,
  identitySessionOptions,
  setIdentitySession,
} from './session-v2';

const session = authSessionSchema.parse({
  user: {
    id: 'fe1d9080-4b4d-47ea-a38b-cea6a038f628',
    login_id: 'admin@example.com',
    name: '관리자',
    role: 'ADMIN',
    department_key: null,
    is_active: true,
    must_change_password: true,
    created_at: '2026-12-15T00:00:00.000Z',
    version: 1,
  },
  csrf_token: 'a'.repeat(43),
});
afterEach(() => vi.unstubAllGlobals());
describe('shared Identity v2 frontend contract', () => {
  it('uses v2 snake_case and a schema-validated response', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json(session));
    vi.stubGlobal('fetch', fetch);
    expect(
      await loginV2({ login_id: ' ADMIN@example.com ', password: 'Secret1!' }),
    ).toEqual(session);
    const [url, options] = fetch.mock.calls[0];
    expect(url).toMatch(/\/v2\/auth\/login$/);
    expect(options.credentials).toBe('include');
    expect(JSON.parse(options.body)).toEqual({
      login_id: 'admin@example.com',
      password: 'Secret1!',
    });
  });
  it('rejects an old or malformed principal rather than trusting a type assertion', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ user: { role: 'CEO' }, csrfToken: 'old' }),
        ),
    );
    await expect(readSessionV2()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });
  it('sends session CSRF on password changes and handles 204', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    expect(
      await changePasswordV2(
        { current_password: 'Current1!', new_password: 'Changed2!' },
        session,
      ),
    ).toBeUndefined();
    expect(fetch.mock.calls[0][1].headers['X-CSRF-Token']).toBe(
      session.csrf_token,
    );
    expect(await logoutV2(session)).toBeUndefined();
  });
  it('preserves field errors, trace ID and retry delay', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            code: 'RATE_LIMITED',
            message: '잠시 후 다시 시도',
            trace_id: 'trace',
            field_errors: { login_id: ['오류'] },
          },
          { status: 429, headers: { 'Retry-After': '900' } },
        ),
      ),
    );
    await expect(readSessionV2()).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      traceId: 'trace',
      retryAfter: '900',
      fieldErrors: { login_id: ['오류'] },
    });
  });
  it('maps only an expired/missing session to anonymous, never a service outage', async () => {
    const client = new QueryClient();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            code: 'UNAUTHENTICATED',
            message: '로그인 필요',
            trace_id: 'trace',
          },
          { status: 401 },
        ),
      ),
    );
    expect(await client.fetchQuery(identitySessionOptions())).toBeNull();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            code: 'SERVICE_UNAVAILABLE',
            message: '연결 실패',
            trace_id: 'trace',
          },
          { status: 503 },
        ),
      ),
    );
    await expect(
      client.fetchQuery(identitySessionOptions()),
    ).rejects.toBeInstanceOf(IdentityApiError);
    client.clear();
  });
  it('clears private and legacy principal data on account changes', async () => {
    const client = new QueryClient();
    client.setQueryData(['private', 'previous-user', 'document'], {
      secret: true,
    });
    client.setQueryData(['session'], { user: { id: 'old' } });
    await setIdentitySession(client, session);
    expect(
      client.getQueryData(['private', 'previous-user', 'document']),
    ).toBeUndefined();
    expect(client.getQueryData(['session'])).toBeUndefined();
    expect(client.getQueryData(identitySessionKey)).toEqual(session);
    client.clear();
  });
});
