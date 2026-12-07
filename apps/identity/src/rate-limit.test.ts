import { expect, it, vi } from 'vitest';
import { fail } from '@papers/server';
import { AuthRateLimiter } from './rate-limit.js';

function limiter() {
  const rate = new AuthRateLimiter({} as never);
  const check = vi.spyOn(rate, 'check').mockResolvedValue();
  const consume = vi.spyOn(rate, 'consume').mockResolvedValue();
  const clear = vi.spyOn(rate, 'clear').mockResolvedValue();
  return { rate, check, consume, clear };
}
it('성공은 실패 횟수를 올리지 않고 완료 후 해당 실패 버킷만 초기화한다', async () => {
  const { rate, consume, clear } = limiter();
  const result = await rate.failures(
    'login-failure',
    'key',
    'LOGIN_FAILED',
    async () => {
      expect(clear).not.toHaveBeenCalled();
      return 'session';
    },
  );
  expect(result).toBe('session');
  expect(consume).not.toHaveBeenCalled();
  expect(clear).toHaveBeenCalledExactlyOnceWith('login-failure', 'key');
});
it('인증 실패만 기록하고 DB 장애나 다른 정책 오류는 실패 횟수에 포함하지 않는다', async () => {
  const { rate, consume, clear } = limiter();
  await expect(
    rate.failures(
      'password-failure',
      'key',
      'CURRENT_PASSWORD_INVALID',
      async () => fail(400, 'CURRENT_PASSWORD_INVALID', 'wrong'),
    ),
  ).rejects.toThrow('wrong');
  expect(consume).toHaveBeenCalledExactlyOnceWith('password-failure', 'key');
  consume.mockClear();
  await expect(
    rate.failures(
      'password-failure',
      'key',
      'CURRENT_PASSWORD_INVALID',
      async () => fail(400, 'PASSWORD_UNCHANGED', 'unchanged'),
    ),
  ).rejects.toThrow('unchanged');
  await expect(
    rate.failures(
      'password-failure',
      'key',
      'CURRENT_PASSWORD_INVALID',
      async () => {
        throw new Error('database');
      },
    ),
  ).rejects.toThrow('database');
  expect(consume).not.toHaveBeenCalled();
  expect(clear).not.toHaveBeenCalled();
});
it('이미 제한된 계정은 비밀번호 확인이나 세션 발급을 실행하지 않는다', async () => {
  const { rate, check, clear, consume } = limiter();
  check.mockImplementation(async () => fail(429, 'AUTH_RATE_LIMIT', 'limited'));
  const action = vi.fn();
  await expect(
    rate.failures('login-failure', 'key', 'LOGIN_FAILED', action),
  ).rejects.toThrow('limited');
  expect(action).not.toHaveBeenCalled();
  expect(clear).not.toHaveBeenCalled();
  expect(consume).not.toHaveBeenCalled();
});
