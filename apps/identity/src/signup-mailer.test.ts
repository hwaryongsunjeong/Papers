import { afterEach, expect, it, vi } from 'vitest';
import { createSignupMailer } from './signup-mailer.js';
afterEach(() => vi.unstubAllEnvs());
it('개발 메일함은 운영 환경이나 외부 웹 주소에서 활성화할 수 없다', () => {
  vi.stubEnv('PB_LOCAL_MAILBOX', '1');
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('WEB_ORIGIN', 'http://localhost:3960');
  expect(createSignupMailer).toThrow('loopback');
  vi.stubEnv('NODE_ENV', 'development');
  vi.stubEnv('WEB_ORIGIN', 'https://papers.example');
  expect(createSignupMailer).toThrow('loopback');
});
it('SMTP 설정이 없으면 성공으로 가장하거나 개발 메일함으로 자동 대체하지 않는다', async () => {
  vi.stubEnv('PB_LOCAL_MAILBOX', '');
  vi.stubEnv('GMAIL_SENDER', '');
  const mailer = createSignupMailer();
  expect(mailer.delivery).toBe('smtp');
  await expect(
    mailer.send({
      email: 'test@example.test',
      code: '123456',
      challengeId: 'fixture',
    }),
  ).rejects.toMatchObject({ status: 503 });
  mailer.close();
});
