import { api } from '@/lib/api/client';
import {
  loginInputSchema,
  registrationSchema,
  acceptInviteSchema,
} from '../schemas/auth';
export async function login(body: unknown, csrf: string) {
  await api('identity', '/auth/login', {
    method: 'POST',
    csrf,
    body: loginInputSchema.parse(body),
  });
}
export async function registerUser(body: unknown, csrf: string) {
  await api('identity', '/auth/register', {
    method: 'POST',
    csrf,
    body: registrationSchema.parse(body),
  });
}
export async function acceptInvitation(
  token: string,
  body: unknown,
  csrf: string,
) {
  await api('identity', `/invites/${encodeURIComponent(token)}/accept`, {
    method: 'POST',
    csrf,
    body: acceptInviteSchema.parse(body),
  });
}
