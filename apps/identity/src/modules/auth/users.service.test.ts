import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Request } from 'express';
import { write } from '@papers/server';
import { UsersService } from './users.service.js';
import type { AuthService } from './auth.service.js';
vi.mock('@papers/server', async (original) => ({
  ...(await original<typeof import('@papers/server')>()),
  write: vi.fn(),
}));
beforeEach(() => vi.clearAllMocks());
function fixture() {
  const user = {
    id: '1c72dd30-181b-4588-8bf0-57384dcae198',
    name: '직원',
    login_id: 'staff@example.com',
    role: 'STAFF',
    dept_key: 'service',
    is_active: 1,
    must_change_password: 0,
    version: 4,
    created_at: '2026-12-15 00:00:00.000',
  };
  const actor = {
    ...user,
    id: 'eabf160c-044a-41d6-8148-e6b23f75d9f0',
    role: 'ADMIN',
    dept_key: null,
  };
  const repository = {
    transaction: async (action: (db: unknown) => unknown) => action({}),
    lockUser: vi.fn(async (_db: unknown, id: string) =>
      id === actor.id ? actor : user,
    ),
    session: vi.fn(async () => actor),
  };
  const auth = {
    principal: vi.fn(async () => ({ user: actor, raw: 'session' })),
    checkCsrf: vi.fn(),
    repository,
  };
  return {
    user,
    actor,
    repository,
    auth,
    service: new UsersService(auth as unknown as AuthService),
    req: {} as Request,
  };
}
describe('administrator employee update', () => {
  it('rejects stale versions before writing', async () => {
    const f = fixture();
    await expect(
      f.service.update(f.req, f.user.id, { name: '변경', version: 3 }),
    ).rejects.toMatchObject({ response: { code: 'VERSION_CONFLICT' } });
    expect(write).not.toHaveBeenCalled();
  });
  it('rejects owner deactivation and a revoked session', async () => {
    const f = fixture();
    await expect(
      f.service.update(f.req, f.actor.id, { is_active: false, version: 4 }),
    ).rejects.toMatchObject({ response: { code: 'OWNER_ACCOUNT' } });
    f.repository.session.mockResolvedValueOnce(undefined as never);
    await expect(
      f.service.update(f.req, f.user.id, { name: '변경', version: 4 }),
    ).rejects.toMatchObject({ response: { code: 'UNAUTHENTICATED' } });
    expect(write).not.toHaveBeenCalled();
  });
  it('revokes sessions in the same transaction when deactivating', async () => {
    const f = fixture();
    await f.service.update(f.req, f.user.id, { is_active: false, version: 4 });
    const calls = vi.mocked(write).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][2]).toEqual(['직원', 0, f.user.id]);
    expect(calls[1][1]).toContain('revoked_at=UTC_TIMESTAMP');
    expect(calls[0][0]).toBe(calls[1][0]);
  });
  it('does not restore old sessions when activating', async () => {
    const f = fixture();
    f.user.is_active = 0;
    await f.service.update(f.req, f.user.id, { is_active: true, version: 4 });
    expect(write).toHaveBeenCalledTimes(1);
    expect(vi.mocked(write).mock.calls[0][2]).toEqual(['직원', 1, f.user.id]);
  });
});

describe('employee deletion', () => {
  it('rejects non-admin actors and administrator targets', async () => {
    const f = fixture();
    const input = { version: 4, confirm_login_id: f.user.login_id };
    await expect(
      f.service.remove(f.req, f.actor.id, input),
    ).rejects.toMatchObject({ response: { code: 'FORBIDDEN' } });
    f.actor.role = 'STAFF';
    await expect(
      f.service.remove(f.req, f.user.id, input),
    ).rejects.toMatchObject({ response: { code: 'FORBIDDEN' } });
    expect(write).not.toHaveBeenCalled();
  });
  it('requires an inactive account, current version and matching email', async () => {
    const f = fixture();
    const input = { version: 4, confirm_login_id: f.user.login_id };
    await expect(
      f.service.remove(f.req, f.user.id, input),
    ).rejects.toMatchObject({ response: { code: 'ACCOUNT_ACTIVE' } });
    f.user.is_active = 0;
    await expect(
      f.service.remove(f.req, f.user.id, { ...input, version: 3 }),
    ).rejects.toMatchObject({ response: { code: 'VERSION_CONFLICT' } });
    await expect(
      f.service.remove(f.req, f.user.id, {
        ...input,
        confirm_login_id: 'someone@example.com',
      }),
    ).rejects.toMatchObject({ response: { code: 'CONFIRMATION_MISMATCH' } });
    expect(write).not.toHaveBeenCalled();
  });
  it('blocks reactivation when the deadline has passed but the sweep has not run', async () => {
    const f = fixture();
    Object.assign(f.user, { is_active: 0, expired: 1 });
    await expect(
      f.service.update(f.req, f.user.id, { version: 4, is_active: true }),
    ).rejects.toMatchObject({ response: { code: 'ACCOUNT_EXPIRED' } });
    expect(write).not.toHaveBeenCalled();
  });
});
