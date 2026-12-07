import { expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './auth.js';
it('같은 비밀번호도 다른 salt로 저장하며 올바른 값만 인증한다', async () => {
  const value = 'local-test-password-27';
  const a = await hashPassword(value),
    b = await hashPassword(value);
  expect(a).not.toBe(b);
  expect(a).not.toContain(value);
  expect(await verifyPassword(value, a)).toBe(true);
  expect(await verifyPassword(value + 'x', a)).toBe(false);
  expect(await verifyPassword(value, 'invalid')).toBe(false);
});
