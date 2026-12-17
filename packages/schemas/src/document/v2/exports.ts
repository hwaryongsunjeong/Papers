import { z } from 'zod';

export const documentExportFormatSchema = z.enum(['pdf', 'csv']);
export const createDocumentExportSchema = z.strictObject({
  request_id: z.uuid(),
  format: documentExportFormatSchema,
  expected_version: z.number().int().positive().max(4294967295),
});
const common = {
  id: z.uuid(),
  document_id: z.uuid(),
  source_version: z.number().int().positive(),
  format: documentExportFormatSchema,
  created_at: z.iso.datetime(),
  expires_at: z.iso.datetime(),
};
export const documentExportFailureSchema = z.enum([
  'RENDER_FAILED',
  'SOURCE_UNAVAILABLE',
  'FILE_TOO_LARGE',
  'STORAGE_FAILED',
]);
export const documentExportSchema = z.discriminatedUnion('status', [
  z.strictObject({ ...common, status: z.literal('queued') }),
  z.strictObject({ ...common, status: z.literal('processing') }),
  z.strictObject({
    ...common,
    status: z.literal('ready'),
    size_bytes: z.number().int().positive().max(104857600),
  }),
  z.strictObject({
    ...common,
    status: z.literal('failed'),
    error_code: documentExportFailureSchema,
  }),
  z.strictObject({ ...common, status: z.literal('expired') }),
]);
export const documentExportDownloadSchema = z.strictObject({
  url: z.url({ protocol: /^https$/ }),
  expires_at: z.iso.datetime(),
  filename: z.string().regex(/^document-[0-9a-f-]{36}\.(pdf|csv)$/),
  content_type: z.enum(['application/pdf', 'text/csv; charset=utf-8']),
  size_bytes: z.number().int().positive().max(104857600),
});
// No body, identity details, bucket, object key or arbitrary callback URL on the bus.
export const documentExportRequestedEventSchema = z.strictObject({
  event_id: z.uuid(),
  type: z.literal('document.export.requested'),
  version: z.literal(1),
  occurred_at: z.iso.datetime(),
  producer: z.literal('document'),
  payload: z.strictObject({
    export_id: z.uuid(),
    document_id: z.uuid(),
    source_version: z.number().int().positive(),
    format: documentExportFormatSchema,
  }),
});
export type CreateDocumentExport = z.infer<typeof createDocumentExportSchema>;
export type DocumentExport = z.infer<typeof documentExportSchema>;
export type DocumentExportFormat = z.infer<typeof documentExportFormatSchema>;
