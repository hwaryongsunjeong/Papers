import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetBucketVersioningCommand,
} from '@aws-sdk/client-s3';
import type { DocumentExportFormat } from '@papers/schemas';
import {
  exportObjectKey,
  exportContentType,
  exportFilename,
} from './storage.js';
import { ExportFailure } from './render.js';
export type Artifact = {
  id: string;
  format: DocumentExportFormat;
  source_version: number;
};
export interface Artifacts {
  upload(job: Artifact, bytes: Buffer): Promise<string>;
  remove(job: Artifact, version: string): Promise<void>;
}
export class S3Artifacts implements Artifacts {
  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
  ) {}
  async verifyVersioning() {
    const result = await this.client.send(
      new GetBucketVersioningCommand({ Bucket: this.bucket }),
      { abortSignal: AbortSignal.timeout(5000) },
    );
    if (result.Status !== 'Enabled')
      throw new Error('Export bucket requires versioning');
  }
  async upload(job: Artifact, bytes: Buffer) {
    const result = await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: exportObjectKey(job.id, job.format),
        Body: bytes,
        ContentType: exportContentType(job.format),
        CacheControl: 'private, no-store',
        ContentDisposition: `attachment; filename="${exportFilename(job.id, job.format)}"`,
        Metadata: {
          'export-id': job.id,
          'source-version': String(job.source_version),
        },
        ServerSideEncryption: 'AES256',
      }),
      { abortSignal: AbortSignal.timeout(20000) },
    );
    if (!result.VersionId || result.VersionId === 'null')
      throw new ExportFailure('STORAGE_FAILED');
    return result.VersionId;
  }
  async remove(job: Artifact, version: string) {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: exportObjectKey(job.id, job.format),
        VersionId: version,
      }),
      { abortSignal: AbortSignal.timeout(10000) },
    );
  }
}
