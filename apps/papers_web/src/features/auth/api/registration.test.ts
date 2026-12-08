import { beforeEach, expect, it, vi } from 'vitest';
import { readSession } from './session';
import { registerUser } from './auth';
import { registerAndRecover } from './registration';
vi.mock('./session', () => ({ readSession: vi.fn() }));
vi.mock('./auth', () => ({ registerUser: vi.fn() }));
const input = {
  name: '팀원',
  email: 'member@example.com',
  password: 'password12345',
  agreements: { terms: 'v1', privacy: 'v1' },
};
const anonymous = { user: null, csrfToken: 'csrf' };
beforeEach(() => vi.resetAllMocks());
it('가입 응답 유실 후 동일 이메일의 인증 세션이면 POST를 재전송하지 않는다', async () => {
  vi.mocked(readSession)
    .mockResolvedValueOnce(anonymous)
    .mockResolvedValueOnce({
      ...anonymous,
      user: { id: 'u1', name: input.name, email: input.email },
    });
  vi.mocked(registerUser).mockRejectedValue(new Error('lost response'));
  await expect(registerAndRecover(input)).resolves.toBeUndefined();
  expect(registerUser).toHaveBeenCalledTimes(1);
});
it('다른 계정의 세션이나 복구 조회 실패는 가입 성공으로 처리하지 않는다', async () => {
  const error = new Error('lost response');
  vi.mocked(readSession)
    .mockResolvedValueOnce(anonymous)
    .mockResolvedValueOnce({
      ...anonymous,
      user: { id: 'u2', name: '다른 팀원', email: 'other@example.com' },
    });
  vi.mocked(registerUser).mockRejectedValue(error);
  await expect(registerAndRecover(input)).rejects.toBe(error);
  expect(registerUser).toHaveBeenCalledTimes(1);
});
