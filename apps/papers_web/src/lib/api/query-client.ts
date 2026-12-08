import type { ZodType } from 'zod';
import { QueryClient } from '@tanstack/react-query';
import { ApiError, api, type Service } from './client';
export const sessionKey = ['session'] as const;
export const apiKey = (userId: string, service: Service, path: string) =>
  ['private', userId, service, path] as const;
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15000,
        gcTime: 60000,
        refetchOnWindowFocus: false,
        retry: (count, error) =>
          count < 1 &&
          error instanceof ApiError &&
          (error.status === 0 || error.status === 503),
        retryDelay: 300,
      },
      mutations: { retry: false },
    },
  });
}
export async function clearPrivateQueries(client: QueryClient) {
  await client.cancelQueries({ queryKey: ['private'] });
  client.removeQueries({ queryKey: ['private'] });
}
/** Includes principal and full URL (space, filters, cursor) to avoid sharing private results. */
export function readApi<T>(
  client: QueryClient,
  userId: string,
  service: Service,
  path: string,
  fresh = false,
  schema?: ZodType<T>,
) {
  return client.fetchQuery({
    queryKey: apiKey(userId, service, path),
    queryFn: ({ signal }) => api<T>(service, path, { signal, schema }),
    staleTime: fresh ? 0 : 15000,
  });
}
function belongsToSpace(
  key: readonly unknown[],
  userId: string,
  spaceId: string,
) {
  if (key[0] !== 'private' || key[1] !== userId || typeof key[3] !== 'string')
    return false;
  if (key[2] === 'workspace-context') return key[3] === spaceId;
  const url = new URL(key[3], 'http://api.local');
  return (
    url.pathname.startsWith('/spaces/' + spaceId + '/') ||
    url.searchParams.get('spaceId') === spaceId
  );
}
export function invalidateSpace(
  client: QueryClient,
  userId: string,
  spaceId: string,
) {
  return client.invalidateQueries({
    predicate: (q) => belongsToSpace(q.queryKey, userId, spaceId),
  });
}

/** Remove both pending and settled results before leaving a deleted space. */
export async function removeSpaceQueries(
  client: QueryClient,
  userId: string,
  spaceId: string,
) {
  const filters = {
    predicate: (q: { queryKey: readonly unknown[] }) =>
      belongsToSpace(q.queryKey, userId, spaceId),
  };
  await client.cancelQueries(filters);
  client.removeQueries(filters);
}
