import { afterEach, expect, it, vi } from 'vitest';
import { rows, write } from '@papers/server';
import type { Identity } from './auth.js';
import { CompanyAdministration } from './company-administration.js';
import { sealToken } from './company-policy.js';

vi.mock('@papers/server', async (original) => ({
  ...(await original<typeof import('@papers/server')>()),
  rows: vi.fn(),
  write: vi.fn().mockResolvedValue(undefined),
  transaction: async (_db: unknown, fn: (db: unknown) => unknown) => fn({}),
}));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

it('한 수신자의 발송 실패가 다른 초대를 막지 않고 해당 초대만 재시도한다', async () => {
  vi.stubEnv(
    'ADMIN_INVITE_ENCRYPTION_KEY',
    'test-only-invitation-key-32-characters',
  );
  const jobs = ['good', 'temporary', 'exhausted'].map((id, index) => ({
    id,
    email: id + '@example.test',
    token_cipher: sealToken('test-only-token'),
    company: '테스트 회사',
    attempt_count: index,
  }));
  vi.mocked(rows).mockResolvedValue(jobs);
  const send = vi.fn(async ({ email }: { email: string }) => {
    if (!email.startsWith('good'))
      throw Object.assign(new Error('private SMTP detail'), {
        code: 'ECONNRESET',
      });
  });
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const service = new CompanyAdministration({
    db: {},
    signupMailer: { send, delivery: 'local' },
  } as unknown as Identity);
  await service.deliver();
  expect(send).toHaveBeenCalledTimes(3);
  const updates = vi.mocked(write).mock.calls.map((call) => call[2]);
  expect(updates).toContainEqual(['local', 'good', expect.any(String)]);
  expect(updates).toContainEqual(['retry', 'temporary', expect.any(String)]);
  expect(updates).toContainEqual(['failed', 'exhausted', expect.any(String)]);
  expect(JSON.stringify(warn.mock.calls)).not.toContain('private SMTP');
});

it('발송 중 재진입은 같은 작업을 다시 발송하지 않고 완료 뒤 다시 조회한다', async () => {
  vi.stubEnv(
    'ADMIN_INVITE_ENCRYPTION_KEY',
    'test-only-invitation-key-32-characters',
  );
  vi.mocked(rows).mockResolvedValue([
    {
      id: 'one',
      email: 'one@example.test',
      company: '회사',
      attempt_count: 0,
      token_cipher: sealToken('test-token'),
    },
  ]);
  let finish!: () => void;
  const send = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const service = new CompanyAdministration({
    db: {},
    signupMailer: { send, delivery: 'local' },
  } as unknown as Identity);
  const running = service.deliver();
  await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
  await service.deliver();
  expect(rows).toHaveBeenCalledOnce();
  finish();
  await running;
  vi.mocked(rows).mockResolvedValue([]);
  await service.deliver();
  expect(rows).toHaveBeenCalledTimes(2);
});
