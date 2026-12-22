import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import {
  rows,
  write,
  transaction,
  digest,
  fail,
  type Sql,
} from '@papers/server';
import {
  documentExportSchema,
  courseReportDataSchema,
  documentExportDownloadSchema,
  documentExportRequestedEventSchema,
  type CreateDocumentExport,
  type IdentityUser,
  type DocumentExportFormat,
} from '@papers/schemas';
import { IdentityV2 } from '../v2/identity.js';
import { DocumentsV2, canRead } from '../v2/documents.js';
import { ExportStorage } from './storage.js';

type Source = {
  id: string;
  dept_key: string;
  status: string;
  version: number;
  kind: string;
  title: string;
  body_blocks: unknown;
  report_data: unknown;
};
type Job = {
  id: string;
  document_id: string;
  source_version: number;
  format: DocumentExportFormat;
  requested_by: string;
  request_hash: string;
  status: string;
  size_bytes: number | null;
  object_version_id: string | null;
  error_code: string | null;
  created_at: string;
  expires_at: string;
};
const iso = (value: string) =>
  new Date(
    value.replace(' ', 'T') + (value.endsWith('Z') ? '' : 'Z'),
  ).toISOString();
const json = (value: unknown) =>
  typeof value === 'string' ? JSON.parse(value) : value;
const columns =
  'id,document_id,source_version,format,requested_by,request_hash,status,size_bytes,object_version_id,error_code,created_at,expires_at';
export function publicExport(job: Job) {
  const status =
    Date.parse(iso(job.expires_at)) <= Date.now() ? 'expired' : job.status;
  return documentExportSchema.parse({
    id: job.id,
    document_id: job.document_id,
    source_version: job.source_version,
    format: job.format,
    status,
    created_at: iso(job.created_at),
    expires_at: iso(job.expires_at),
    ...(status === 'ready' ? { size_bytes: Number(job.size_bytes) } : {}),
    ...(status === 'failed' ? { error_code: job.error_code } : {}),
  });
}
@Injectable()
export class DocumentExports {
  constructor(
    private readonly identity: IdentityV2,
    private readonly documents: DocumentsV2,
    private readonly storage: ExportStorage,
  ) {}
  private async actor(req: Request) {
    const user = await this.identity.session(req);
    if (!user.is_active) fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
    return user;
  }
  private async source(db: Sql, user: IdentityUser, id: string, lock = false) {
    const [doc] = await rows<Source>(
      db,
      `SELECT id,dept_key,status,version,kind,title,body_blocks,report_data FROM document WHERE id=? AND deleted_at IS NULL ${lock ? 'FOR UPDATE' : ''}`,
      [id],
    );
    if (!doc || !canRead(user, doc))
      fail(404, 'DOCUMENT_NOT_FOUND', '문서를 찾을 수 없습니다.');
    if (doc.kind !== 'general' && doc.status !== 'confirmed')
      fail(409, 'INVALID_TRANSITION', '확정된 보고서만 내보낼 수 있습니다.');
    return doc;
  }
  async create(req: Request, id: string, input: CreateDocumentExport) {
    const user = await this.actor(req);
    // DEFAULT: opt in only after the export consumer, versioned private bucket and IAM are ready.
    if (process.env.DOCUMENT_EXPORT_REQUESTS_ENABLED !== 'true')
      fail(503, 'EXPORT_NOT_ENABLED', '내보내기를 준비하고 있습니다.');
    this.storage.configuration();
    return transaction(this.documents.db, async (db) => {
      const doc = await this.source(db, user, id, true);
      if (doc.version !== input.expected_version)
        fail(
          409,
          'VERSION_CONFLICT',
          '문서가 변경되었습니다. 최신 문서에서 다시 요청해 주세요.',
        );
      if (
        input.format === 'csv' &&
        (!['lms_summary', 'lms_parent', 'lms_course'].includes(doc.kind) ||
          !doc.report_data)
      )
        fail(
          422,
          'EXPORT_FORMAT_UNSUPPORTED',
          '이 문서는 CSV 내보내기를 지원하지 않습니다.',
        );
      if (input.format === 'csv' && doc.kind === 'lms_course') {
        let valid = false;
        try {
          valid = courseReportDataSchema.safeParse(
            json(doc.report_data),
          ).success;
        } catch {
          /* legacy or invalid snapshot */
        }
        if (!valid)
          fail(
            422,
            'EXPORT_FORMAT_UNSUPPORTED',
            '이 강좌 보고서의 저장 형식은 CSV를 지원하지 않습니다.',
          );
      }
      const hash = digest(
        JSON.stringify([id, input.expected_version, input.format]),
      );
      const jobId = randomUUID();
      // DEFAULT: jobs and download eligibility expire 24 hours after acceptance.
      await write(
        db,
        `INSERT INTO document_export(id,document_id,source_version,format,requested_by,request_id,request_hash,snapshot,expires_at) VALUES(?,?,?,?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 24 HOUR)) ON DUPLICATE KEY UPDATE request_id=request_id`,
        [
          jobId,
          id,
          doc.version,
          input.format,
          user.id,
          input.request_id,
          hash,
          JSON.stringify({
            version: 1,
            document_id: id,
            source_version: doc.version,
            kind: doc.kind,
            title: doc.title,
            body: json(doc.body_blocks),
            report_data: json(doc.report_data),
          }),
        ],
      );
      const [job] = await rows<Job>(
        db,
        `SELECT ${columns} FROM document_export WHERE requested_by=? AND request_id=? FOR UPDATE`,
        [user.id, input.request_id],
      );
      if (job.request_hash !== hash)
        fail(
          409,
          'IDEMPOTENCY_CONFLICT',
          '같은 요청 ID로 다른 내보내기를 요청할 수 없습니다.',
        );
      if (job.id === jobId) {
        const event = documentExportRequestedEventSchema.parse({
          event_id: jobId,
          type: 'document.export.requested',
          version: 1,
          occurred_at: iso(job.created_at),
          producer: 'document',
          payload: {
            export_id: jobId,
            document_id: id,
            source_version: doc.version,
            format: input.format,
          },
        });
        await write(
          db,
          'INSERT INTO document_outbox(event_id,event_type,aggregate_id,payload) VALUES(?,?,?,?)',
          [event.event_id, event.type, jobId, JSON.stringify(event.payload)],
        );
      }
      return publicExport(job);
    });
  }
  private async authorized(req: Request, id: string) {
    const user = await this.actor(req);
    const [job] = await rows<Job>(
      this.documents.db,
      `SELECT ${columns} FROM document_export WHERE id=? AND requested_by=?`,
      [id, user.id],
    );
    if (!job) fail(404, 'EXPORT_NOT_FOUND', '내보내기를 찾을 수 없습니다.');
    const doc = await this.source(this.documents.db, user, job.document_id);
    return { job, doc };
  }
  async get(req: Request, id: string) {
    return publicExport((await this.authorized(req, id)).job);
  }
  async download(req: Request, id: string) {
    const { job, doc } = await this.authorized(req, id);
    const view = publicExport(job);
    if (view.status === 'expired')
      fail(
        410,
        'EXPORT_EXPIRED',
        '내보내기가 만료되었습니다. 다시 요청해 주세요.',
      );
    if (view.status !== 'ready')
      fail(409, 'EXPORT_NOT_READY', '다운로드할 파일이 준비되지 않았습니다.');
    if (job.source_version !== doc.version)
      fail(
        409,
        'EXPORT_SOURCE_CHANGED',
        '문서가 변경되었습니다. 다시 내보내 주세요.',
      );
    if (!job.object_version_id || job.object_version_id === 'null')
      fail(
        503,
        'EXPORT_FILE_INVALID',
        '내보낸 파일 정보를 확인할 수 없습니다.',
      );
    const result = await this.storage.download({
      id: job.id,
      format: job.format,
      source_version: job.source_version,
      size_bytes: view.size_bytes,
      object_version_id: job.object_version_id,
      expires_at: new Date(iso(job.expires_at)),
    });
    // Recheck after storage I/O as well; previously issued links expire within 60s.
    const fresh = await this.authorized(req, id);
    if (
      fresh.doc.version !== job.source_version ||
      publicExport(fresh.job).status !== 'ready' ||
      fresh.job.object_version_id !== job.object_version_id
    )
      fail(
        409,
        'EXPORT_SOURCE_CHANGED',
        '문서 또는 내보내기가 변경되었습니다. 다시 요청해 주세요.',
      );
    if (Date.parse(result.expires_at) <= Date.now())
      fail(
        410,
        'EXPORT_EXPIRED',
        '내보내기가 만료되었습니다. 다시 요청해 주세요.',
      );
    return documentExportDownloadSchema.parse(result);
  }
}
