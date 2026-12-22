import { z } from 'zod';
import {
  createDocumentRequestSchema,
  importDocumentRequestSchema,
  uploadReportSchema,
  type ImportDocumentRequest,
  documentTransitionRequestSchema,
  rejectDocumentRequestSchema,
  updateDocumentRequestSchema,
  documentSchema,
  documentsResponseSchema,
  type AuthSession,
  type CreateDocumentRequest,
  type UpdateDocumentRequest,
  type DocumentSummary,
} from '@papers/schemas';
import { createV2Client } from '@/lib/api/v2-client';
export const documentRequest = createV2Client(
  () =>
    process.env.NEXT_PUBLIC_DOCUMENT_API_URL ??
    (process.env.NODE_ENV === 'production'
      ? '/api/document'
      : 'http://localhost:4020'),
);
export async function listDocumentsV2(signal: AbortSignal) {
  const items: DocumentSummary[] = [];
  let cursor: string | null = null;
  do {
    const page: { items: DocumentSummary[]; next_cursor: string | null } =
      await documentRequest(
        'documents?limit=100' +
          (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''),
        documentsResponseSchema,
        { signal },
      );
    items.push(...page.items);
    cursor = page.next_cursor;
  } while (cursor);
  return items;
}
export const readDocumentV2 = (id: string, signal?: AbortSignal) =>
  documentRequest('documents/' + encodeURIComponent(id), documentSchema, {
    signal,
  });
export const previewUploadReportV2 = (
  input: ImportDocumentRequest,
  session: AuthSession,
  signal: AbortSignal,
) =>
  documentRequest('documents/import/preview', uploadReportSchema, {
    method: 'POST',
    csrf: session.csrf_token,
    body: importDocumentRequestSchema.parse(input),
    signal,
    timeoutMs: 40_000,
  });
export const importDocumentV2 = (
  input: ImportDocumentRequest,
  session: AuthSession,
) =>
  documentRequest('documents/import', documentSchema, {
    method: 'POST',
    csrf: session.csrf_token,
    body: importDocumentRequestSchema.parse(input),
  });
export const createDocumentV2 = (
  input: CreateDocumentRequest,
  session: AuthSession,
) =>
  documentRequest('documents', documentSchema, {
    method: 'POST',
    csrf: session.csrf_token,
    body: createDocumentRequestSchema.parse(input),
  });
export const updateDocumentV2 = (
  id: string,
  input: UpdateDocumentRequest,
  session: AuthSession,
) =>
  documentRequest('documents/' + encodeURIComponent(id), documentSchema, {
    method: 'PATCH',
    csrf: session.csrf_token,
    body: updateDocumentRequestSchema.parse(input),
  });
export const documentListKey = ['private', 'documents', 'v2'] as const;
export const documentDetailKey = (id: string) =>
  ['private', 'document', 'v2', id] as const;

export async function transitionDocumentV2(
  id: string,
  action: 'request_review' | 'approve' | 'reject',
  input: { version: number; reason?: string },
  session: AuthSession,
) {
  const body =
    action === 'reject'
      ? rejectDocumentRequestSchema.parse(input)
      : documentTransitionRequestSchema.parse(input);
  return documentRequest(
    'documents/' +
      encodeURIComponent(id) +
      '/' +
      (action === 'request_review' ? 'request-review' : action),
    documentSchema,
    {
      method: 'POST',
      csrf: session.csrf_token,
      body,
    },
  );
}

export const deleteDocumentV2 = (id: string, session: AuthSession) =>
  documentRequest('documents/' + encodeURIComponent(id), z.undefined(), {
    method: 'DELETE',
    csrf: session.csrf_token,
  });
export const setDocumentStarV2 = (
  id: string,
  starred: boolean,
  session: AuthSession,
) =>
  documentRequest(
    'documents/' + encodeURIComponent(id) + '/star',
    z.undefined(),
    { method: starred ? 'PUT' : 'DELETE', csrf: session.csrf_token },
  );
