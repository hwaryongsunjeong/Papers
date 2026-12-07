import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';

export type Invite = {
  companyId: string;
  company: string;
  email: string;
  existingAccount: boolean;
  state: string;
};
export type PendingInvitation = {
  id: string;
  companyId: string;
  company: string;
  expiresAt: string;
};

export const inviteOptions = (token: string) =>
  queryOptions({
    queryKey: ['admin-invite', token] as const,
    queryFn: () => api<Invite>('identity', '/admin-invitations/' + token),
    retry: false,
  });
export const pendingInvitationsKey = (userId: string) =>
  apiKey(userId, 'identity', '/auth/invitations');
