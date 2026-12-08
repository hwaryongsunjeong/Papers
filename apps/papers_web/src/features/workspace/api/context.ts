import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { readAllPages } from '@/lib/api/pagination';
import { readApi } from '@/lib/api/query-client';
import type { Space } from '@/lib/api/client';
import { catalogItemSchema } from '@/features/catalog/schemas/catalog';
import { documentSchema } from '@/features/documents/schemas/document';
import { memberSchema } from '@/features/auth/schemas/session';
const catalogPage = z.object({
  items: z.array(catalogItemSchema),
  nextCursor: z.string().nullable(),
});
const memberPage = z.object({
  items: z.array(memberSchema),
  nextCursor: z.string().nullable(),
});
const documentPage = z.object({
  items: z.array(documentSchema),
  nextCursor: z.string().nullable(),
});

export function workspaceContextOptions(
  client: QueryClient,
  userId: string,
  space: Space | undefined,
  cursor?: string,
  fresh = false,
) {
  return queryOptions({
    queryKey: [
      'private',
      userId,
      'workspace-context',
      space?.id ?? '',
      cursor ?? '',
      space?.role ?? '',
      space?.version ?? 0,
    ] as const,
    enabled: !!userId && !!space,
    staleTime: fresh ? 0 : 15000,
    queryFn: async () => {
      if (!space) throw new Error('부서를 선택해 주세요.');
      const base = '/spaces/' + space.id;
      const [templates, blocks, members, documents] = await Promise.all([
        readAllPages(base + '/templates?limit=100', (path) =>
          readApi(client, userId, 'document', path, fresh, catalogPage),
        ),
        readAllPages(base + '/blocks?limit=100', (path) =>
          readApi(client, userId, 'document', path, fresh, catalogPage),
        ),
        readAllPages(
          `/companies/${space.companyId}/members?limit=100&spaceId=${space.id}`,
          (path) =>
            readApi(client, userId, 'identity', path, fresh, memberPage),
        ),
        space.role === 'admin'
          ? Promise.resolve({
              items: [] as z.infer<typeof documentSchema>[],
              nextCursor: null,
            })
          : readApi(
              client,
              userId,
              'document',
              base +
                '/documents?limit=30' +
                (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''),
              true,
              documentPage,
            ),
      ]);
      return {
        templates: templates.items,
        blocks: blocks.items,
        members: members.items,
        docs: documents.items,
        nextCursor: documents.nextCursor,
      };
    },
  });
}
