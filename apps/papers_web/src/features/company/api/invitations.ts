import {
  legacyInvitationInputSchema,
  claimInvitationInputSchema,
} from '../schemas/invitations';
import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';

import {
  invitationSchema,
  pendingInvitationSchema,
  pendingInvitationsSchema,
  setupSchema,
  tokenSchema,
} from '../schemas/invitations';
import type { z } from 'zod';
export type Invite = z.infer<typeof invitationSchema>;
export type PendingInvitation = z.infer<typeof pendingInvitationSchema>;
export const inviteOptions = (token: string) =>
  queryOptions({
    queryKey: ['admin-invite', token] as const,
    queryFn: () =>
      api('identity', '/admin-invitations/' + encodeURIComponent(token), {
        schema: invitationSchema,
      }),
    retry: false,
  });
export const pendingInvitationsKey = (userId: string) =>
  apiKey(userId, 'identity', '/auth/invitations');

export const pendingInvitationsOptions = (userId: string) =>
  queryOptions({
    queryKey: pendingInvitationsKey(userId),
    queryFn: ({ signal }) =>
      api('identity', '/auth/invitations', {
        signal,
        schema: pendingInvitationsSchema,
      }),
  });
export const readAdministratorSetup = (
  companyId: string,
  signal?: AbortSignal,
) =>
  api(
    'identity',
    `/companies/${encodeURIComponent(companyId)}/administrator-setup`,
    { signal, schema: setupSchema },
  );
export async function acceptPendingInvitation(id: string, csrf: string) {
  await api('identity', `/auth/invitations/${encodeURIComponent(id)}/accept`, {
    method: 'POST',
    csrf,
  });
}
export async function claimAdministratorInvitation(
  token: string,
  body: unknown,
  csrf: string,
) {
  await api(
    'identity',
    `/admin-invitations/${encodeURIComponent(token)}/claim`,
    { method: 'POST', csrf, body: claimInvitationInputSchema.parse(body) },
  );
}
export const createLegacyInvitation = (
  companyId: string,
  body: unknown,
  csrf: string,
) =>
  api('identity', `/companies/${encodeURIComponent(companyId)}/invites`, {
    method: 'POST',
    csrf,
    body: legacyInvitationInputSchema.parse(body),
    schema: tokenSchema,
  });
