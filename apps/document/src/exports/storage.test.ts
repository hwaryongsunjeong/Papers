import 'reflect-metadata';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { S3Client, HeadObjectCommand } from '@aws-sdk/client-s3';
import { ExportStorage, exportObjectKey } from './storage.js';
const id = '10000000-0000-4000-8000-000000000001';
const input = {
  id,
  format: 'pdf' as const,
  source_version: 2,
  size_bytes: 40,
  object_version_id: 'immutable-v2',
  expires_at: new Date(Date.now() + 3600000),
};
const metadata = {
  ContentLength: 40,
  ContentType: 'application/pdf',
  Metadata: { 'export-id': id, 'source-version': '2' },
};
let storage: ExportStorage;
beforeEach(() => {
  vi.stubEnv('DOCUMENT_EXPORT_BUCKET', 'test-private-exports');
  vi.stubEnv('AWS_REGION', 'us-east-1');
  vi.stubEnv('AWS_ACCESS_KEY_ID', 'test-access-key');
  vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'test-secret-key');
  vi.stubEnv('AWS_SESSION_TOKEN', '');
  storage = new ExportStorage();
});
afterEach(() => {
  storage.onModuleDestroy();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it('signs an immutable object version with attachment and no-store, bounded to 60s', async () => {
  const head = vi
    .spyOn(S3Client.prototype, 'send')
    .mockResolvedValue(metadata as never);
  const result = await storage.download(input);
  const command = head.mock.calls[0][0] as HeadObjectCommand;
  expect(command.input).toEqual({
    Bucket: 'test-private-exports',
    Key: exportObjectKey(id, 'pdf'),
    VersionId: 'immutable-v2',
  });
  const url = new URL(result.url);
  expect(url.protocol).toBe('https:');
  expect(url.searchParams.get('versionId')).toBe('immutable-v2');
  expect(url.searchParams.get('X-Amz-Expires')).toBe('60');
  expect(url.searchParams.get('response-content-disposition')).toContain(
    'attachment;',
  );
  expect(url.searchParams.get('response-cache-control')).toBe(
    'private, no-store',
  );
  const short = await storage.download({
    ...input,
    expires_at: new Date(Date.now() + 10000),
  });
  expect(
    Number(new URL(short.url).searchParams.get('X-Amz-Expires')),
  ).toBeLessThanOrEqual(10);
});
it('fails closed for object mismatch, missing files, outages and expiry', async () => {
  const head = vi.spyOn(S3Client.prototype, 'send');
  for (const change of [
    { ContentLength: 41 },
    { ContentType: 'text/html' },
    { Metadata: { 'export-id': 'other' } },
  ]) {
    head.mockResolvedValue({ ...metadata, ...change } as never);
    await expect(storage.download(input)).rejects.toMatchObject({
      status: 503,
    });
  }
  head.mockRejectedValue({ $metadata: { httpStatusCode: 404 } });
  await expect(storage.download(input)).rejects.toMatchObject({ status: 410 });
  head.mockRejectedValue(new Error('private storage error'));
  await expect(storage.download(input)).rejects.toMatchObject({ status: 503 });
  head.mockResolvedValue(metadata as never);
  await expect(
    storage.download({ ...input, expires_at: new Date(Date.now() - 1) }),
  ).rejects.toMatchObject({ status: 410 });
});
