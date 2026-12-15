import { expect, it, vi } from 'vitest';
import type { ExecutionContext } from '@nestjs/common';
import { AuthGuard } from './auth.guard.js';
import { AuthController } from './auth.controller.js';
import type { AuthService } from './auth.service.js';

it('requires a fully enabled principal and CSRF on future business mutations', async () => {
  const auth = {
    principal: vi.fn().mockResolvedValue({ raw: 'token' }),
    checkCsrf: vi.fn(),
  };
  const request = { method: 'POST' };
  const context = {
    getClass: () => class BusinessController {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  expect(
    await new AuthGuard(auth as unknown as AuthService).canActivate(context),
  ).toBe(true);
  expect(auth.principal).toHaveBeenCalledWith(request);
  expect(auth.checkCsrf).toHaveBeenCalledWith(request, 'token');
  auth.principal.mockRejectedValue(new Error('PASSWORD_CHANGE_REQUIRED'));
  await expect(
    new AuthGuard(auth as unknown as AuthService).canActivate(context),
  ).rejects.toThrow('PASSWORD_CHANGE_REQUIRED');
});
it('lets only the authentication controller perform its own temporary-password checks', async () => {
  const auth = { principal: vi.fn() };
  const context = {
    getClass: () => AuthController,
  } as unknown as ExecutionContext;
  expect(
    await new AuthGuard(auth as unknown as AuthService).canActivate(context),
  ).toBe(true);
  expect(auth.principal).not.toHaveBeenCalled();
});
