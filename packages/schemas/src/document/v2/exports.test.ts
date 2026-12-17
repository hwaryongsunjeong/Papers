import { describe, it, expect } from 'vitest';
import {
  createDocumentExportSchema,
  documentExportSchema,
  documentExportDownloadSchema,
  documentExportRequestedEventSchema,
} from './exports';
const id = '10000000-0000-4000-8000-000000000001';
describe('document export contract', () => {
  it('accepts only bounded version, format and idempotency key; rejects storage/actor overrides', () => {
    const request = { request_id: id, format: 'pdf', expected_version: 1 };
    expect(createDocumentExportSchema.parse(request)).toEqual(request);
    for (const change of [
      { expected_version: 0 },
      { expected_version: 1.5 },
      { format: 'html' },
      { request_id: '../file' },
      { bucket: 'other' },
      { requested_by: id },
      { body: 'untrusted' },
    ])
      expect(
        createDocumentExportSchema.safeParse({ ...request, ...change }).success,
      ).toBe(false);
  });
  it('requires file size only for ready and a safe error code only for failed', () => {
    const job = {
      id,
      document_id: id,
      source_version: 1,
      format: 'pdf',
      created_at: '2026-12-17T00:00:00Z',
      expires_at: '2026-12-18T00:00:00Z',
    };
    for (const status of ['queued', 'processing', 'expired'])
      expect(documentExportSchema.safeParse({ ...job, status }).success).toBe(
        true,
      );
    expect(
      documentExportSchema.safeParse({ ...job, status: 'ready' }).success,
    ).toBe(false);
    expect(
      documentExportSchema.safeParse({ ...job, status: 'ready', size_bytes: 5 })
        .success,
    ).toBe(true);
    expect(
      documentExportSchema.safeParse({
        ...job,
        status: 'queued',
        size_bytes: 5,
      }).success,
    ).toBe(false);
    expect(
      documentExportSchema.safeParse({
        ...job,
        status: 'failed',
        error_code: 'RENDER_FAILED',
      }).success,
    ).toBe(true);
    expect(
      documentExportSchema.safeParse({
        ...job,
        status: 'failed',
        error_code: 'SQL password=secret',
      }).success,
    ).toBe(false);
  });
  it('restricts downloads to HTTPS and export events to metadata only', () => {
    const result = {
      url: 'https://files.example.test/object',
      expires_at: '2026-12-17T00:01:00Z',
      filename: `document-${id}.pdf`,
      content_type: 'application/pdf',
      size_bytes: 5,
    };
    expect(documentExportDownloadSchema.safeParse(result).success).toBe(true);
    expect(
      documentExportDownloadSchema.safeParse({
        ...result,
        url: 'http://files.example.test/object',
      }).success,
    ).toBe(false);
    const event = {
      event_id: id,
      type: 'document.export.requested',
      version: 1,
      producer: 'document',
      occurred_at: '2026-12-17T00:00:00Z',
      payload: {
        export_id: id,
        document_id: id,
        source_version: 1,
        format: 'pdf',
      },
    };
    expect(documentExportRequestedEventSchema.safeParse(event).success).toBe(
      true,
    );
    expect(
      documentExportRequestedEventSchema.safeParse({
        ...event,
        payload: { ...event.payload, body: 'secret' },
      }).success,
    ).toBe(false);
  });
});
