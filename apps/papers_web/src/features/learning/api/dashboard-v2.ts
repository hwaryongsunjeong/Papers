import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import {
  learningDashboardQuerySchema,
  learningDashboardResponseSchema,
  learningLogsQuerySchema,
  learningLogsResponseSchema,
  type LearningDashboardQuery,
  type LearningLogsQuery,
} from '@papers/schemas';
import { documentRequest } from '@/features/documents/api/documents-v2';
import { apiKey } from '@/lib/api/query-client';

function search(input: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) params.set(key, String(value));
  }
  return params.toString();
}

export function learningDashboardV2Options(
  principal: string,
  input: LearningDashboardQuery,
) {
  const query = learningDashboardQuerySchema.parse(input);
  const path = 'dashboards/learning?' + search(query);
  return queryOptions({
    queryKey: apiKey(principal, 'document', '/v2/' + path),
    queryFn: ({ signal }) =>
      documentRequest(path, learningDashboardResponseSchema, { signal }),
  });
}

export function learningLogsV2Options(
  principal: string,
  input: Omit<LearningLogsQuery, 'cursor'>,
) {
  const query = learningLogsQuerySchema.parse(input);
  const path = 'dashboards/learning/logs?' + search(query);
  return infiniteQueryOptions({
    queryKey: apiKey(principal, 'document', '/v2/' + path),
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) =>
      documentRequest(
        'dashboards/learning/logs?' +
          search({ ...query, cursor: pageParam ?? undefined }),
        learningLogsResponseSchema,
        { signal },
      ),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
}
