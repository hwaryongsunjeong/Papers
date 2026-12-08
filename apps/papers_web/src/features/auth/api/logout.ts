import { api } from '@/lib/api/client';
export function logout(csrf: string) {
  return api('identity', '/auth/logout', { method: 'POST', csrf });
}
