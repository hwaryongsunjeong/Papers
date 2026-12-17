import {
  documentsQuerySchema,
  documentsResponseSchema,
  type DocumentsQuery,
} from '@papers/schemas';
import { documentRequest } from '@/features/documents/api/documents-v2';
export function documentSearchParams(query: DocumentsQuery) {
  const valid = documentsQuerySchema.parse(query);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(valid))
    if (value !== undefined)
      params.set(key, Array.isArray(value) ? value.join(',') : String(value));
  return params;
}
export function searchDocumentsV2(
  query: DocumentsQuery,
  cursor: string | null,
  signal?: AbortSignal,
) {
  return documentRequest(
    'documents?' +
      documentSearchParams({
        ...query,
        cursor: cursor ?? undefined,
      }).toString(),
    documentsResponseSchema,
    { signal },
  );
}
