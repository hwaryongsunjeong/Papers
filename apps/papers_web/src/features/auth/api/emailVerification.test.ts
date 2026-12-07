import { expect, it } from 'vitest';
import { isEmailVerified, type EmailProof } from './emailVerification';
it('다음 버튼은 서버가 인증한 이메일과 유효한 증명이 모두 일치해야 활성화한다', () => {
  const now = Date.parse('2026-12-03T00:00:00Z');
  const proof: EmailProof = {
    state: 'verified',
    email: 'hello@example.com',
    challengeId: 'proof',
    verifiedUntil: '2026-12-03T00:30:00Z',
  };
  expect(isEmailVerified(proof, ' HELLO@example.com ', now)).toBe(true);
  expect(isEmailVerified(proof, 'other@example.com', now)).toBe(false);
  expect(
    isEmailVerified(
      proof,
      'hello@example.com',
      Date.parse(proof.verifiedUntil!),
    ),
  ).toBe(false);
  for (const state of [
    'none',
    'sending',
    'pending',
    'failed',
    'consumed',
    'expired',
  ] as const)
    expect(isEmailVerified({ ...proof, state }, proof.email!, now)).toBe(false);
  expect(
    isEmailVerified({ ...proof, challengeId: undefined }, proof.email!, now),
  ).toBe(false);
  expect(isEmailVerified(null, proof.email!, now)).toBe(false);
});
