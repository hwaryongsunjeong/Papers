import { queryOptions, type QueryKey } from '@tanstack/react-query';
import { z } from 'zod';
import { api, type Service } from '@/lib/api/client';
import { readAllPages } from '@/lib/api/pagination';
export function resourceOptions<T>(
  service: Service,
  path: string,
  schema: z.ZodType<T>,
  queryKey: QueryKey,
  enabled: boolean,
) {
  return queryOptions({
    queryKey,
    enabled,
    staleTime: 30000,
    queryFn: ({ signal }) => api(service, path, { signal, schema }),
  });
}
export function resourceListOptions<T>(
  service: Service,
  path: string,
  itemSchema: z.ZodType<T>,
  queryKey: QueryKey,
  enabled: boolean,
) {
  const schema = z.object({
    items: z.array(itemSchema),
    nextCursor: z.string().nullable().optional(),
  });
  return queryOptions({
    queryKey,
    enabled,
    staleTime: 30000,
    queryFn: async ({ signal }) =>
      (
        await readAllPages(path, (page) =>
          api(service, page, { signal, schema }),
        )
      ).items,
  });
}
