import { expect, it } from 'vitest';
import { proofState, codeDigest } from './email-verification.js';

it('인증번호 해시는 이메일과 발송 ID 및 서버 키에 결합된다', () => {
  const hash = codeDigest('secret', 'id', 'a@example.com', '123456');
  expect(hash).toMatch(/^[a-f0-9]{64}$/);
  for (const args of [
    ['other', 'id', 'a@example.com', '123456'],
    ['secret', 'new-id', 'a@example.com', '123456'],
    ['secret', 'id', 'b@example.com', '123456'],
    ['secret', 'id', 'a@example.com', '654321'],
  ])
    expect(codeDigest(...(args as [string, string, string, string]))).not.toBe(
      hash,
    );
});

it('인증 완료·소비·번호 만료를 서로 구분한다', () => {
  const row = {
    status: 'pending',
    expires_at: '2026-12-03 00:10:00.000',
    verified_until: null,
  };
  const now = Date.parse('2026-12-03T00:11:00Z');
  expect(proofState(row, now)).toBe('expired');
  expect(
    proofState(
      { ...row, status: 'verified', verified_until: '2026-12-03 00:30:00.000' },
      now,
    ),
  ).toBe('verified');
  expect(
    proofState(
      { ...row, status: 'verified', verified_until: '2026-12-03 00:11:00.000' },
      now,
    ),
  ).toBe('expired');
  expect(proofState({ ...row, status: 'consumed' }, now)).toBe('consumed');
  expect(proofState(undefined, now)).toBe('none');
});
