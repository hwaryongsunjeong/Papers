import { accountSchema } from '../schemas/session';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { clearPrivateQueries, sessionKey } from '@/lib/api/query-client';
import type { QueryClient } from '@tanstack/react-query';
export const sessionOptions = () =>
  queryOptions({
    queryKey: sessionKey,
    queryFn: ({ signal }) =>
      api('identity', '/auth/me', { signal, schema: accountSchema }),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
  });
export async function refreshSession(client: QueryClient) {
  await client.cancelQueries({ queryKey: sessionKey });
  await clearPrivateQueries(client);
  return client.fetchQuery(sessionOptions());
}
export function useSession(enabled = true) {
  const client = useQueryClient();
  const query = useQuery({ ...sessionOptions(), enabled });
  return {
    ...query,
    // A failed background refresh is not proof of logout. Keep the mounted
    // editor draft; a successful anonymous/new-account response resets it.
    account: query.data,
    refresh: () => refreshSession(client),
  };
}

export const readSession = () =>
  api('identity', '/auth/me', { schema: accountSchema });
