import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import {
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { fail } from '@papers/server';
import type { DocumentExportFormat } from '@papers/schemas';

export const exportFilename = (id: string, format: DocumentExportFormat) =>
  `document-${id}.${format}`;
export const exportObjectKey = (id: string, format: DocumentExportFormat) =>
  `document-exports/${id}/document.${format}`;
export const exportContentType = (format: DocumentExportFormat) =>
  format === 'pdf' ? 'application/pdf' : 'text/csv; charset=utf-8';

@Injectable()
export class ExportStorage implements OnModuleDestroy {
  private client?: S3Client;
  configuration() {
    const bucket = process.env.DOCUMENT_EXPORT_BUCKET;
    const region = process.env.AWS_REGION;
    if (
      !bucket ||
      !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket) ||
      !region
    )
      fail(
        503,
        'EXPORT_STORAGE_UNAVAILABLE',
        '내보내기 저장소가 준비되지 않았습니다.',
      );
    return { bucket, region };
  }
  async download(input: {
    id: string;
    format: DocumentExportFormat;
    source_version: number;
    size_bytes: number;
    object_version_id: string;
    expires_at: Date;
  }) {
    const { bucket, region } = this.configuration();
    this.client ??= new S3Client({
      region,
      maxAttempts: 2,
      requestHandler: { connectionTimeout: 3000, requestTimeout: 5000 },
    });
    const params = {
      Bucket: bucket,
      Key: exportObjectKey(input.id, input.format),
      VersionId: input.object_version_id,
    };
    let head;
    try {
      head = await this.client.send(new HeadObjectCommand(params), {
        abortSignal: AbortSignal.timeout(5000),
      });
    } catch (error) {
      if (
        (error as { $metadata?: { httpStatusCode?: number } }).$metadata
          ?.httpStatusCode === 404
      )
        fail(
          410,
          'EXPORT_FILE_UNAVAILABLE',
          '내보낸 파일이 만료되었거나 삭제되었습니다.',
        );
      fail(
        503,
        'EXPORT_STORAGE_UNAVAILABLE',
        '내보낸 파일을 확인할 수 없습니다.',
      );
    }
    if (
      head.ContentLength !== input.size_bytes ||
      head.ContentType !== exportContentType(input.format) ||
      head.Metadata?.['export-id'] !== input.id ||
      head.Metadata?.['source-version'] !== String(input.source_version)
    )
      fail(
        503,
        'EXPORT_FILE_INVALID',
        '내보낸 파일 정보를 확인할 수 없습니다.',
      );
    // DEFAULT: signed links last at most 60 seconds, never beyond job expiry.
    const signingDate = new Date();
    const ttl = Math.min(
      60,
      Math.floor((input.expires_at.getTime() - signingDate.getTime()) / 1000),
    );
    if (ttl < 1)
      fail(
        410,
        'EXPORT_EXPIRED',
        '내보내기가 만료되었습니다. 다시 요청해 주세요.',
      );
    const filename = exportFilename(input.id, input.format);
    let url: string;
    try {
      url = await getSignedUrl(
        this.client,
        new GetObjectCommand({
          ...params,
          ResponseContentDisposition: `attachment; filename="${filename}"`,
          ResponseContentType: exportContentType(input.format),
          ResponseCacheControl: 'private, no-store',
        }),
        { expiresIn: ttl, signingDate },
      );
    } catch {
      fail(
        503,
        'EXPORT_STORAGE_UNAVAILABLE',
        '다운로드 링크를 발급하지 못했습니다.',
      );
    }
    return {
      url,
      expires_at: new Date(signingDate.getTime() + ttl * 1000).toISOString(),
      filename,
      content_type: exportContentType(input.format),
      size_bytes: input.size_bytes,
    };
  }
  onModuleDestroy() {
    this.client?.destroy();
  }
}
