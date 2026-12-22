import { randomUUID } from 'node:crypto';
import { rows, write, transaction, type database } from '@papers/server';
import {
  documentExportRequestedEventSchema,
  type DocumentExportFormat,
} from '@papers/schemas';
import { IdentityV2 } from '../v2/identity.js';
import {
  parseSnapshot,
  renderExport,
  ExportFailure,
  MAX_EXPORT_BYTES,
  type ExportSnapshot,
} from './render.js';
import type { Artifacts } from './artifacts.js';

type Pool = ReturnType<typeof database>;
type Job = {
  id: string;
  document_id: string;
  source_version: number;
  format: DocumentExportFormat;
  requested_by: string;
  status: string;
  snapshot: unknown;
  attempts: number;
  busy: number;
  expired: number;
  object_version_id: string | null;
};
type Source = {
  kind: string;
  version: number;
  dept_key: string;
  status: string;
};
export type WorkerResult =
  | 'ready'
  | 'duplicate'
  | 'expired'
  | 'failed'
  | 'retry'
  | 'busy'
  | 'lease_lost';
export class ExportWorker {
  constructor(
    private readonly db: Pool,
    private readonly artifacts: Artifacts,
    private readonly identity: Pick<IdentityV2, 'people'>,
    private readonly render: (
      snapshot: ExportSnapshot,
      format: DocumentExportFormat,
    ) => Promise<Buffer> = renderExport,
  ) {}
  private async accessible(job: Job) {
    const people = await this.identity.people([job.requested_by]);
    const actor = people.find((p) => p.id === job.requested_by);
    const [doc] = await rows<Source>(
      this.db,
      'SELECT kind,version,dept_key,status FROM document WHERE id=? AND deleted_at IS NULL',
      [job.document_id],
    );
    if (
      !actor?.is_active ||
      !doc ||
      (doc.kind !== 'general' && doc.status !== 'confirmed') ||
      doc.version !== job.source_version ||
      !(actor.role === 'ADMIN'
        ? doc.status === 'confirmed'
        : actor.department_key === doc.dept_key)
    )
      throw new ExportFailure('SOURCE_UNAVAILABLE', true);
  }
  async accept(body: string): Promise<WorkerResult> {
    // Raw SNS delivery only. Queue policy must restrict SendMessage to the configured topic.
    const event = documentExportRequestedEventSchema.parse(JSON.parse(body));
    const lease = randomUUID();
    const claim = await transaction(this.db, async (db) => {
      const [job] = await rows<Job>(
        db,
        'SELECT *,expires_at<=UTC_TIMESTAMP(3) AS expired,leased_until>UTC_TIMESTAMP(3) AS busy FROM document_export WHERE id=? FOR UPDATE',
        [event.payload.export_id],
      );
      if (!job) throw new Error('Export job missing'); // no ACK: retry/DLQ, never lose intent
      if (
        event.event_id !== job.id ||
        event.payload.document_id !== job.document_id ||
        event.payload.source_version !== job.source_version ||
        event.payload.format !== job.format
      )
        throw new Error('Export event mismatch');
      if (job.expired) return { result: 'expired' as const };
      if (job.status === 'ready' || job.status === 'failed')
        return { result: 'duplicate' as const };
      if (job.busy) return { result: 'busy' as const };
      // DEFAULT: three processing attempts, including a crashed worker's expired lease.
      if (job.attempts >= 3) {
        await write(
          db,
          "UPDATE document_export SET status='failed',error_code='RENDER_FAILED',lease_token=NULL,leased_until=NULL WHERE id=?",
          [job.id],
        );
        return { result: 'failed' as const };
      }
      await write(
        db,
        "UPDATE document_export SET status='processing',error_code=NULL,attempts=attempts+1,lease_token=?,leased_until=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 180 SECOND) WHERE id=?",
        [lease, job.id],
      );
      return { job };
    });
    if (claim.result) return claim.result;
    const job = claim.job;
    let uploaded: string | undefined;
    let phase: 'SOURCE_UNAVAILABLE' | 'RENDER_FAILED' | 'STORAGE_FAILED' =
      'SOURCE_UNAVAILABLE';
    try {
      await this.accessible(job);
      phase = 'RENDER_FAILED';
      const snapshot = parseSnapshot(job.snapshot);
      if (
        snapshot.document_id !== job.document_id ||
        snapshot.source_version !== job.source_version
      )
        throw new ExportFailure('RENDER_FAILED', true);
      const bytes = await this.render(snapshot, job.format);
      if (!bytes.length || bytes.length > MAX_EXPORT_BYTES)
        throw new ExportFailure('FILE_TOO_LARGE', true);
      phase = 'SOURCE_UNAVAILABLE';
      await this.accessible(job);
      const [active] = await rows<{ id: string }>(
        this.db,
        'SELECT id FROM document_export WHERE id=? AND lease_token=? AND leased_until>UTC_TIMESTAMP(3) AND expires_at>UTC_TIMESTAMP(3)',
        [job.id, lease],
      );
      if (!active) return 'lease_lost';
      phase = 'STORAGE_FAILED';
      uploaded = await this.artifacts.upload(job, bytes);
      phase = 'SOURCE_UNAVAILABLE';
      await this.accessible(job);
      // Fence late workers; the document check also closes the render/upload edit race.
      const done = await write(
        this.db,
        `UPDATE document_export e SET status='ready',size_bytes=?,object_version_id=?,error_code=NULL,lease_token=NULL,leased_until=NULL WHERE e.id=? AND e.lease_token=? AND e.leased_until>UTC_TIMESTAMP(3) AND e.expires_at>UTC_TIMESTAMP(3) AND EXISTS (SELECT 1 FROM document d WHERE d.id=e.document_id AND d.deleted_at IS NULL AND d.version=e.source_version)`,
        [bytes.length, uploaded, job.id, lease],
      );
      if (done.affectedRows !== 1) {
        await this.artifacts.remove(job, uploaded);
        uploaded = undefined;
        return 'lease_lost';
      }
      return 'ready';
    } catch (error) {
      // A committed ready update with a lost response must never have its artifact deleted.
      const [current] = await rows<{
        status: string;
        object_version_id: string | null;
      }>(
        this.db,
        'SELECT status,object_version_id FROM document_export WHERE id=?',
        [job.id],
      );
      if (
        uploaded &&
        current?.status === 'ready' &&
        current.object_version_id === uploaded
      )
        return 'ready';
      if (uploaded) await this.artifacts.remove(job, uploaded);
      const code = error instanceof ExportFailure ? error.code : phase;
      const failed =
        (error instanceof ExportFailure && error.permanent) ||
        job.attempts + 1 >= 3;
      const saved = await write(
        this.db,
        `UPDATE document_export SET status=?,error_code=?,lease_token=NULL,leased_until=NULL WHERE id=? AND lease_token=?`,
        [failed ? 'failed' : 'queued', failed ? code : null, job.id, lease],
      );
      return saved.affectedRows !== 1
        ? 'lease_lost'
        : failed
          ? 'failed'
          : 'retry';
    }
  }
  async cleanupOnce() {
    // Repeated deletion is safe. Never delete job/request claims (idempotency survives cleanup).
    const jobs = await rows<Job>(
      this.db,
      'SELECT * FROM document_export WHERE cleaned_at IS NULL AND expires_at<=UTC_TIMESTAMP(3) AND (leased_until IS NULL OR leased_until<=UTC_TIMESTAMP(3)) ORDER BY expires_at LIMIT 20',
    );
    for (const job of jobs) {
      if (job.object_version_id)
        await this.artifacts.remove(job, job.object_version_id);
      await write(
        this.db,
        'UPDATE document_export SET snapshot=JSON_OBJECT(),cleaned_at=UTC_TIMESTAMP(3),lease_token=NULL,leased_until=NULL WHERE id=? AND expires_at<=UTC_TIMESTAMP(3) AND (leased_until IS NULL OR leased_until<=UTC_TIMESTAMP(3))',
        [job.id],
      );
    }
    return jobs.length;
  }
}
export async function receiveExport(
  worker: Pick<ExportWorker, 'accept'>,
  body: string,
  ack: () => Promise<void>,
) {
  const result = await worker.accept(body);
  if (['ready', 'duplicate', 'expired', 'failed'].includes(result)) await ack();
  return result;
}
