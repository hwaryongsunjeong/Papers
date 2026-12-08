import { z } from 'zod';
import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';
import { readAllPages } from '@/lib/api/pagination';
import { memberSchema } from '@/features/auth/schemas/session';
export const personSchema = memberSchema.extend({ email: z.string() });
export type Person = z.infer<typeof personSchema>;
const pageSchema = z.object({
  items: z.array(personSchema),
  nextCursor: z.string().nullable().optional(),
});
export const membersOptions = (userId: string, companyId: string) =>
  queryOptions({
    queryKey: apiKey(
      userId,
      'identity',
      '/companies/' + companyId + '/members',
    ),
    staleTime: 0,
    queryFn: async ({ signal }) =>
      (
        await readAllPages(
          `/companies/${encodeURIComponent(companyId)}/members?limit=100`,
          (path) => api('identity', path, { signal, schema: pageSchema }),
        )
      ).items,
  });
const patchSchema = z.object({
  role: z.string().optional(),
  status: z.string().optional(),
});
export async function updateMember(
  companyId: string,
  id: string,
  body: unknown,
  csrf: string,
) {
  await api(
    'identity',
    `/companies/${encodeURIComponent(companyId)}/members/${encodeURIComponent(id)}`,
    { method: 'PATCH', csrf, body: patchSchema.parse(body) },
  );
}
