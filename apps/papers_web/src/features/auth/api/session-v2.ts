import {
  queryOptions,
  useQuery,
  type QueryClient,
} from '@tanstack/react-query';
import type { AuthSession } from '@papers/schemas';
import { clearPrivateQueries, sessionKey } from '@/lib/api/query-client';
import { IdentityApiError, readSessionV2 } from './identity-v2';

export const identitySessionKey = ['identity-session', 'v2'] as const;
export const identitySessionOptions = () =>
  queryOptions({
    queryKey: identitySessionKey,
    queryFn: async ({ signal }): Promise<AuthSession | null> => {
      try {
        return await readSessionV2(signal);
      } catch (error) {
        if (
          error instanceof IdentityApiError &&
          error.code === 'UNAUTHENTICATED' &&
          error.status === 401
        )
          return null;
        throw error;
      }
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });
export const useIdentitySession = () => useQuery(identitySessionOptions());
export async function setIdentitySession(
  client: QueryClient,
  session: AuthSession | null,
) {
  await client.cancelQueries({ queryKey: identitySessionKey });
  await clearPrivateQueries(client);
  await client.cancelQueries({ queryKey: sessionKey });
  client.removeQueries({ queryKey: sessionKey });
  client.setQueryData(identitySessionKey, session);
}
