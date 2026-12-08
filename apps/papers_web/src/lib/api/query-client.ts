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
export function invalidateSpace(
  client: QueryClient,
  userId: string,
  spaceId: string,
) {
  return client.invalidateQueries({
    predicate: (q) =>
      q.queryKey[0] === 'private' &&
      q.queryKey[1] === userId &&
      typeof q.queryKey[3] === 'string' &&
      q.queryKey[3].startsWith('/spaces/' + spaceId + '/'),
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
      q.queryKey[0] === 'private' &&
      q.queryKey[1] === userId &&
      typeof q.queryKey[3] === 'string' &&
      (q.queryKey[3].startsWith('/spaces/' + spaceId + '/') ||
        q.queryKey[3].includes('spaceId=' + spaceId)),
  };
  await client.cancelQueries(filters);
  client.removeQueries(filters);
}
