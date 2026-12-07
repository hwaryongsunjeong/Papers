import { expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import type { Identity } from './auth.js';
import { IdentityController } from './controller.js';
vi.mock('./auth.js', () => ({
  Identity: class {},
  verifyPassword: async () => true,
  hashPassword: async () => 'encoded',
}));
vi.mock('@papers/server', async (original) => ({
  ...(await original<typeof import('@papers/server')>()),
  rows: async () => [{ id: 'user', password_hash: 'encoded' }],
  transaction: async (
    _db: unknown,
    action: (db: unknown) => Promise<unknown>,
  ) => action({}),
}));

it('성공 처리의 DB 초기화가 실패하면 세션 쿠키를 응답에 쓰지 않는다', async () => {
  const setSession = vi.fn();
  const identity = {
    db: {},
    mutation: async () => {},
    throttle: async () => {},
    session: async () => ({ sessionToken: 'fixture', csrfToken: 'fixture' }),
    setSession,
    loginAttempt: async (
      _req: unknown,
      _email: string,
      action: () => Promise<unknown>,
    ) => {
      await action();
      throw new Error('bucket reset failed');
    },
  } as unknown as Identity;
  await expect(
    new IdentityController(identity).login({} as Request, {} as Response, {
      email: 'user@example.test',
      password: 'fixture',
    }),
  ).rejects.toThrow('bucket reset failed');
  expect(setSession).not.toHaveBeenCalled();
});
