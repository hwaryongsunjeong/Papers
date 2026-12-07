import { describe, expect, it } from 'vitest';
import { batchInput, sealToken, openToken } from './company-policy.js';
import { randomBytes } from 'node:crypto';
describe('company invitations', () => {
  it('normalizes, deduplicates and rejects malformed batches before issuing', () => {
    const requestId = '883d9242-4db0-4bc2-9220-ef30d534db4e';
    expect(
      batchInput.parse({
        emails: ['A@example.com', 'a@example.com'],
        requestId,
      }).emails,
    ).toEqual(['a@example.com']);
    expect(
      batchInput.safeParse({ emails: ['a@example.com', 'wrong'], requestId })
        .success,
    ).toBe(false);
    expect(
      batchInput.safeParse({
        emails: Array(51).fill('a@example.com'),
        requestId,
      }).success,
    ).toBe(false);
  });
  it('authenticates encrypted invitation tokens without persisting plaintext', () => {
    const key = randomBytes(32),
      secret = 'only-in-the-email';
    const sealed = sealToken(secret, key);
    expect(sealed).not.toContain(secret);
    expect(openToken(sealed, key)).toBe(secret);
    expect(() => openToken(sealed, randomBytes(32))).toThrow();
    const modified = Buffer.from(sealed, 'base64');
    modified[30] ^= 1;
    expect(() => openToken(modified.toString('base64'), key)).toThrow();
  });
});
