import {
  createDocumentExportSchema,
  documentExportSchema,
  documentExportDownloadSchema,
  type AuthSession,
  type CreateDocumentExport,
} from '@papers/schemas';
import { documentRequest } from './documents-v2';

export const createDocumentExport = (
  id: string,
  input: CreateDocumentExport,
  session: AuthSession,
) =>
  documentRequest(
    `documents/${encodeURIComponent(id)}/exports`,
    documentExportSchema,
    {
      method: 'POST',
      csrf: session.csrf_token,
      body: createDocumentExportSchema.parse(input),
    },
  );
export const readDocumentExport = (id: string, signal?: AbortSignal) =>
  documentRequest(`exports/${encodeURIComponent(id)}`, documentExportSchema, {
    signal,
  });
export const readExportDownload = (id: string) =>
  documentRequest(
    `exports/${encodeURIComponent(id)}/download`,
    documentExportDownloadSchema,
  );

/** Fetch a fresh short-lived URL only when the user asks to download. Never cache it. */
export async function downloadDocumentExport(id: string) {
  const file = await readExportDownload(id);
  const link = document.createElement('a');
  link.href = file.url;
  link.download = file.filename;
  link.rel = 'noopener noreferrer';
  link.referrerPolicy = 'no-referrer';
  document.body.append(link);
  link.click();
  link.remove();
}
