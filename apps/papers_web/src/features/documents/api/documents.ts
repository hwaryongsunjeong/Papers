import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';
import {
  documentSchema,
  createDocumentSchema,
  saveDocumentSchema,
  commentsSchema,
  historySchema,
  type CreateDocumentInput,
  type SaveDocumentInput,
} from '../schemas/document';

export const documentPath = (spaceId: string, id: string) =>
  `/spaces/${encodeURIComponent(spaceId)}/documents/${encodeURIComponent(id)}`;
export const documentQuery = (userId: string, spaceId: string, id: string) => {
  const path = documentPath(spaceId, id);
  return queryOptions({
    queryKey: [...apiKey(userId, 'document', path), 'editor-document'],
    queryFn: () => api('document', path, { schema: documentSchema }),
    staleTime: 0,
  });
};
export function createServerDocument(
  spaceId: string,
  input: CreateDocumentInput,
  csrf: string,
) {
  return api('document', `/spaces/${encodeURIComponent(spaceId)}/documents`, {
    method: 'POST',
    csrf,
    body: createDocumentSchema.parse(input),
    schema: documentSchema,
  });
}
export function saveServerDocument(
  spaceId: string,
  id: string,
  input: SaveDocumentInput,
  csrf: string,
) {
  return api('document', documentPath(spaceId, id), {
    method: 'PATCH',
    csrf,
    body: saveDocumentSchema.parse(input),
    schema: documentSchema,
  });
}
export function transitionServerDocument(
  spaceId: string,
  id: string,
  action: 'review-request' | 'approve' | 'reject',
  version: number,
  reason: string | undefined,
  csrf: string,
) {
  return api('document', `${documentPath(spaceId, id)}/${action}`, {
    method: 'POST',
    csrf,
    body: { version, ...(reason ? { reason } : {}) },
    schema: documentSchema,
  });
}
export function deleteServerDocument(
  spaceId: string,
  id: string,
  version: number,
  csrf: string,
) {
  return api('document', documentPath(spaceId, id), {
    method: 'DELETE',
    csrf,
    body: { version },
  });
}
export function readDocumentComments(path: string) {
  return api('document', path, { schema: commentsSchema });
}
export function readDocumentHistory(spaceId: string, id: string) {
  return api('document', documentPath(spaceId, id) + '/history', {
    schema: historySchema,
  });
}
