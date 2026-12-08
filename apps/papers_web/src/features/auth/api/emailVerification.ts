import { api } from '@/lib/api/client';
import { readSession } from './session';
import {
  emailProofSchema,
  emailRequestSchema,
  emailVerifySchema,
} from '../schemas/auth';
import type { z } from 'zod';
export type EmailProof = z.infer<typeof emailProofSchema>;
export const emailStatus = () =>
  api('identity', '/auth/signup/email/status', { schema: emailProofSchema });
export async function emailAction(action: 'request' | 'verify', body: unknown) {
  const account = await readSession();
  return api('identity', '/auth/signup/email/' + action, {
    method: 'POST',
    csrf: account.csrfToken,
    body: (action === 'request' ? emailRequestSchema : emailVerifySchema).parse(
      body,
    ),
    schema: emailProofSchema,
    timeoutMs: 30000,
  });
}
export function isEmailVerified(
  proof: EmailProof | null,
  email: string,
  now: number,
) {
  return !!(
    proof?.state === 'verified' &&
    proof.email === email.trim().toLowerCase() &&
    proof.challengeId &&
    proof.verifiedUntil &&
    Date.parse(proof.verifiedUntil) > now
  );
}
