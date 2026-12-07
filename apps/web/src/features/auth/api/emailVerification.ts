import { api, type Account } from '@/lib/api/client';
export type EmailProof = {
  state:
    | 'none'
    | 'sending'
    | 'pending'
    | 'verified'
    | 'expired'
    | 'failed'
    | 'consumed';
  email?: string;
  challengeId?: string;
  expiresAt?: string;
  resendAfter?: string;
  verifiedUntil?: string;
  delivery?: 'smtp' | 'local';
};
export const emailStatus = () =>
  api<EmailProof>('identity', '/auth/signup/email/status');
export async function emailAction(action: 'request' | 'verify', body: unknown) {
  const account = await api<Account>('identity', '/auth/me');
  return api<EmailProof>('identity', '/auth/signup/email/' + action, {
    method: 'POST',
    csrf: account.csrfToken,
    body,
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
