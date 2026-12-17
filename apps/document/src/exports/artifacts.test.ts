import { expect, it, vi } from 'vitest';
import type { S3Client } from '@aws-sdk/client-s3';
import { S3Artifacts } from './artifacts.js';
const job = {
  id: '10000000-0000-4000-8000-000000000001',
  format: 'pdf' as const,
  source_version: 7,
};
it('requires versioning and writes immutable private artifacts with matching download metadata', async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce({ Status: 'Enabled' })
    .mockResolvedValueOnce({ VersionId: 'version-a' })
    .mockResolvedValueOnce({});
  const store = new S3Artifacts({ send } as unknown as S3Client, 'test-bucket');
  await store.verifyVersioning();
  expect(await store.upload(job, Buffer.from('pdf'))).toBe('version-a');
  expect(send.mock.calls[1][0].input).toMatchObject({
    Key: `document-exports/${job.id}/document.pdf`,
    ContentType: 'application/pdf',
    CacheControl: 'private, no-store',
    ServerSideEncryption: 'AES256',
    Metadata: { 'export-id': job.id, 'source-version': '7' },
  });
  await store.remove(job, 'version-a');
  expect(send.mock.calls[2][0].input.VersionId).toBe('version-a');
});
it('rejects suspended/unversioned stores and uploads without a real version ID', async () => {
  const send = vi.fn().mockResolvedValue({ Status: 'Suspended' });
  const store = new S3Artifacts({ send } as unknown as S3Client, 'test-bucket');
  await expect(store.verifyVersioning()).rejects.toThrow();
  for (const value of [{}, { VersionId: 'null' }]) {
    send.mockResolvedValueOnce(value);
    await expect(store.upload(job, Buffer.from('pdf'))).rejects.toThrow(
      'STORAGE_FAILED',
    );
  }
});
