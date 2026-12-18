import { queryOptions } from '@tanstack/react-query';
import {
  courseAnalyticsListSchema,
  courseAnalyticsSchema,
  lmsIdSchema,
} from '@papers/schemas';
import { documentRequest } from '@/features/documents/api/documents-v2';
import { apiKey } from '@/lib/api/query-client';

export function courseListOptions(user: string) {
  const path = 'dashboards/courses?period=d30';
  return queryOptions({
    queryKey: apiKey(user, 'document', '/v2/' + path),
    queryFn: ({ signal }) =>
      documentRequest(path, courseAnalyticsListSchema, { signal }),
    retry: false,
  });
}
export function courseOptions(user: string, track: string) {
  const path =
    'dashboards/courses/' + encodeURIComponent(track) + '?period=d30';
  return queryOptions({
    queryKey: apiKey(user, 'document', '/v2/' + path),
    queryFn: ({ signal }) => {
      lmsIdSchema.parse(track);
      return documentRequest(path, courseAnalyticsSchema, { signal });
    },
    retry: false,
  });
}
