import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { digest } from '@papers/server';
import { hashPassword } from '../../auth.js';
import { AuthService, csrfFor } from './auth.service.js';
import { AuthRepository, type SessionRow } from './auth.repository.js';

const raw = 'session-secret-not-sent-as-csrf';
async function fixture() {
  const user: SessionRow = {
    id: 'fe1d9080-4b4d-47ea-a38b-cea6a038f628',
    login_id: 'a@example.com',
    name: '관리자',
    role: 'ADMIN',
    dept_key: null,
    is_active: 1,
    must_change_password: 1,
    created_at: '2026-12-15 00:00:00.000',
    version: 1,
    password_hash: await hashPassword('Current1!'),
    session_id: 'session-id',
    session_id_hash: digest(raw),
  };
  const repository = {
    db: {},
    byLogin: vi.fn(async () => user),
    lockUser: vi.fn(async () => user),
    session: vi.fn(async () => user),
    createSession: vi.fn(),
    revoke: vi.fn(),
    changePassword: vi.fn(),
    transaction: vi.fn(async (action: (db: unknown) => Promise<unknown>) =>
      action({}),
    ),
  };
  const service = new AuthService(repository as unknown as AuthRepository);
  vi.spyOn(service.limiter, 'consume').mockResolvedValue();
  vi.spyOn(service.limiter, 'check').mockResolvedValue();
  vi.spyOn(service.limiter, 'clear').mockResolvedValue();
  const req = {
    headers: { cookie: 'pb_session=' + raw },
    ip: '127.0.0.1',
    get: (key: string) =>
      ({
        origin: process.env.WEB_ORIGIN ?? 'http://localhost:3960',
        'x-csrf-token': csrfFor(raw),
      })[key],
  } as unknown as Request;
  const res = { cookie: vi.fn() } as unknown as Response;
  return { service, repository, user, req, res };
}
async function errorCode(action: Promise<unknown>, code: string) {
  await expect(action).rejects.toMatchObject({
    response: expect.objectContaining({ code }),
  });
}
describe('Identity v2 authentication', () => {
  it('returns a validated session and only stores a session hash; cookie lasts 12 hours', async () => {
    const { service, repository, req, res } = await fixture();
    const result = await service.login(req, res, {
      login_id: 'a@example.com',
      password: 'Current1!',
    });
    expect(result.user.must_change_password).toBe(true);
    expect(result).not.toHaveProperty('password_hash');
    const calls = vi.mocked(res.cookie).mock.calls as unknown as [
      string,
      string,
      Record<string, unknown>,
    ][];
    const sessionCookie = calls.find(([name]) => name === 'pb_session')!;
    expect(sessionCookie[2]).toMatchObject({
      httpOnly: true,
      maxAge: 43_200_000,
      sameSite: 'lax',
    });
    expect(repository.createSession.mock.calls[0]).toContain(
      digest(sessionCookie[1]),
    );
    expect(repository.createSession.mock.calls[0]).not.toContain(
      sessionCookie[1],
    );
    expect(result.csrf_token).toBe(csrfFor(sessionCookie[1]));
  });
  it('rejects disabled users and wrong passwords using the same code', async () => {
    const { service, req, res, user } = await fixture();
    await errorCode(
      service.login(req, res, { login_id: user.login_id, password: 'Wrong1!' }),
      'INVALID_CREDENTIALS',
    );
    user.is_active = 0;
    await errorCode(
      service.login(req, res, {
        login_id: user.login_id,
        password: 'Current1!',
      }),
      'INVALID_CREDENTIALS',
    );
  });
  it('does not set cookies if the account becomes inactive under the lock', async () => {
    const { service, repository, req, res, user } = await fixture();
    repository.lockUser.mockResolvedValue({ ...user, is_active: 0 });
    await errorCode(
      service.login(req, res, {
        login_id: user.login_id,
        password: 'Current1!',
      }),
      'INVALID_CREDENTIALS',
    );
    expect(res.cookie).not.toHaveBeenCalled();
  });
  it('allows /me but denies business access with a temporary password', async () => {
    const { service, req } = await fixture();
    expect((await service.me(req)).user.must_change_password).toBe(true);
    await errorCode(service.principal(req), 'PASSWORD_CHANGE_REQUIRED');
  });
  it('fails closed for a missing or expired session', async () => {
    const { service, repository, req } = await fixture();
    repository.session.mockResolvedValue(undefined as unknown as SessionRow);
    await errorCode(service.me(req), 'UNAUTHENTICATED');
  });
  it('changes the password using the current session ID and never extends the session', async () => {
    const { service, repository, req, user } = await fixture();
    await service.changePassword(req, {
      current_password: 'Current1!',
      new_password: 'Changed2!',
    });
    expect(repository.changePassword).toHaveBeenCalledWith(
      expect.anything(),
      user.id,
      expect.stringMatching(/^scrypt\$/),
      user.session_id,
    );
    expect(repository.createSession).not.toHaveBeenCalled();
  });
  it('rejects invalid current passwords and reuse without writing', async () => {
    const { service, repository, req } = await fixture();
    await errorCode(
      service.changePassword(req, {
        current_password: 'Wrong1!',
        new_password: 'Changed2!',
      }),
      'INVALID_CREDENTIALS',
    );
    await errorCode(
      service.changePassword(req, {
        current_password: 'Current1!',
        new_password: 'Current1!',
      }),
      'PASSWORD_REUSED',
    );
    expect(repository.changePassword).not.toHaveBeenCalled();
  });
  it('rejects another session CSRF token before writing', async () => {
    const { service, repository, req } = await fixture();
    const get = req.get.bind(req);
    req.get = ((name: string) =>
      name === 'x-csrf-token'
        ? csrfFor('another-session')
        : get(name)) as Request['get'];
    await errorCode(
      service.changePassword(req, {
        current_password: 'Current1!',
        new_password: 'Changed2!',
      }),
      'CSRF_INVALID',
    );
    expect(repository.changePassword).not.toHaveBeenCalled();
  });
  it('rejects login from an untrusted Origin', async () => {
    const { service, repository, req, res, user } = await fixture();
    req.get = (() => 'https://untrusted.example') as unknown as Request['get'];
    await errorCode(
      service.login(req, res, {
        login_id: user.login_id,
        password: 'Current1!',
      }),
      'ORIGIN_DENIED',
    );
    expect(repository.byLogin).not.toHaveBeenCalled();
  });
  it('rechecks revocation before changing the password', async () => {
    const { service, repository, req } = await fixture();
    repository.session
      .mockResolvedValueOnce(await repository.session())
      .mockResolvedValueOnce(undefined as unknown as SessionRow);
    await errorCode(
      service.changePassword(req, {
        current_password: 'Current1!',
        new_password: 'Changed2!',
      }),
      'UNAUTHENTICATED',
    );
    expect(repository.changePassword).not.toHaveBeenCalled();
  });
  it('blocks a settings write if the session was revoked while waiting for the account lock', async () => {
    const { service, repository, user, req } = await fixture();
    user.must_change_password = 0;
    repository.session
      .mockResolvedValueOnce(user)
      .mockResolvedValueOnce(undefined as unknown as SessionRow);
    const save = vi.fn();
    await errorCode(service.updateSettings(req, save), 'UNAUTHENTICATED');
    expect(save).not.toHaveBeenCalled();
  });
  it('revokes and clears the current session on logout', async () => {
    const { service, repository, req, res } = await fixture();
    await service.logout(req, res);
    expect(repository.revoke).toHaveBeenCalledWith(
      expect.anything(),
      digest(raw),
    );
    expect(res.cookie).toHaveBeenCalledWith(
      'pb_session',
      '',
      expect.objectContaining({ maxAge: 0 }),
    );
  });
});
