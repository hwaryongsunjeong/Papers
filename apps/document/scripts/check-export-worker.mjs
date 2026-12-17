import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { S3Client } from '@aws-sdk/client-s3';
import { ExportWorker, receiveExport } from '../dist/exports/worker.js';
import { S3Artifacts } from '../dist/exports/artifacts.js';
import {
  ExportFailure,
  renderExport,
  exportCsv,
} from '../dist/exports/render.js';
import { DocumentOutboxPublisher } from '../dist/events/publisher.js';

export async function checkExportWorker({
  db,
  call,
  actor,
  sourceId,
  enableRealStorage,
}) {
  const identity = {
    people: async () => [
      {
        id: actor,
        name: '검증 학습자',
        role: 'STAFF',
        department_key: 'service',
        is_active: true,
      },
    ],
  };
  const artifacts = {
    uploads: 0,
    removed: [],
    upload: async () => {
      artifacts.uploads++;
      return 'test-version-' + randomUUID();
    },
    remove: async (job, version) => {
      artifacts.removed.push([job.id, version]);
    },
  };
  const body = {
    version: 1,
    sections: [
      {
        heading: '',
        blocks: [
          { type: 'heading', content: '한글 문서 검증' },
          {
            type: 'paragraph',
            content: '텍스트와 표, 여러 페이지를 확인합니다.',
          },
          {
            type: 'table',
            content: {
              type: 'tableContent',
              rows: [
                { cells: ['이름', '점수'] },
                { cells: ['검증 학습자', '95'] },
              ],
            },
          },
        ],
      },
    ],
  };
  await db.execute(
    'UPDATE document SET body_blocks=?,title=?,version=1,deleted_at=NULL WHERE id=?',
    [JSON.stringify(body), '내보내기 검증', sourceId],
  );
  const create = async (format = 'pdf', documentId = sourceId) =>
    call(`documents/${documentId}/exports`, {
      method: 'POST',
      body: { request_id: randomUUID(), format, expected_version: 1 },
      status: 202,
    });
  const message = async (job) => {
    const [[event]] = await db.query(
      'SELECT * FROM document_outbox WHERE event_id=?',
      [job.id],
    );
    return JSON.stringify({
      event_id: event.event_id,
      type: event.event_type,
      version: 1,
      producer: 'document',
      occurred_at: new Date(
        event.occurred_at.replace(' ', 'T') + 'Z',
      ).toISOString(),
      payload:
        typeof event.payload === 'string'
          ? JSON.parse(event.payload)
          : event.payload,
    });
  };
  const get = async (job) => {
    const [[row]] = await db.query('SELECT * FROM document_export WHERE id=?', [
      job.id,
    ]);
    return row;
  };
  const worker = new ExportWorker(db, artifacts, identity, async () =>
    Buffer.from('%PDF-test'),
  );
  const job = await create(),
    msg = await message(job);
  const outcomes = await Promise.all([worker.accept(msg), worker.accept(msg)]);
  assert(outcomes.includes('ready'));
  assert(outcomes.every((x) => ['ready', 'busy', 'duplicate'].includes(x)));
  assert.equal(artifacts.uploads, 1);
  assert.equal(await worker.accept(msg), 'duplicate');
  let ack = 0;
  await receiveExport(worker, msg, async () => {
    ack++;
  });
  assert.equal(ack, 1);
  const bad = JSON.parse(msg);
  bad.payload.source_version = 2;
  await assert.rejects(
    receiveExport(worker, JSON.stringify(bad), async () => {
      ack++;
    }),
  );
  assert.equal(ack, 1);
  const leased = await create();
  await db.execute(
    "UPDATE document_export SET status='processing',attempts=1,lease_token=?,leased_until=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 10 SECOND) WHERE id=?",
    [randomUUID(), leased.id],
  );
  assert.equal(
    await receiveExport(worker, await message(leased), async () => {
      ack++;
    }),
    'busy',
  );
  assert.equal(ack, 1);
  await db.execute(
    'UPDATE document_export SET leased_until=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE id=?',
    [leased.id],
  );
  assert.equal(await worker.accept(await message(leased)), 'ready');
  assert.equal((await get(leased)).attempts, 2);
  const failJob = await create();
  const failing = new ExportWorker(db, artifacts, identity, async () => {
    throw new ExportFailure('RENDER_FAILED');
  });
  for (const expected of ['retry', 'retry', 'failed'])
    assert.equal(await failing.accept(await message(failJob)), expected);
  assert.equal((await get(failJob)).error_code, 'RENDER_FAILED');
  const revoked = await create();
  const denied = new ExportWorker(
    db,
    artifacts,
    { people: async () => [] },
    async () => {
      throw Error('must not render');
    },
  );
  assert.equal(await denied.accept(await message(revoked)), 'failed');
  assert.equal((await get(revoked)).error_code, 'SOURCE_UNAVAILABLE');
  const unavailable = await create();
  const noIdentity = new ExportWorker(db, artifacts, {
    people: async () => {
      throw Error('unavailable');
    },
  });
  assert.equal(await noIdentity.accept(await message(unavailable)), 'retry');
  const changed = await create();
  const editing = new ExportWorker(db, artifacts, identity, async () => {
    await db.execute('UPDATE document SET version=2 WHERE id=?', [sourceId]);
    return Buffer.from('render');
  });
  assert.equal(await editing.accept(await message(changed)), 'failed');
  await db.execute('UPDATE document SET version=1 WHERE id=?', [sourceId]);
  const stale = await create();
  const fencing = new ExportWorker(db, artifacts, identity, async () => {
    await db.execute('UPDATE document_export SET lease_token=? WHERE id=?', [
      randomUUID(),
      stale.id,
    ]);
    return Buffer.from('render');
  });
  const count = artifacts.uploads;
  assert.equal(await fencing.accept(await message(stale)), 'lease_lost');
  assert.equal(artifacts.uploads, count);
  const storageFailure = await create();
  const brokenStore = new ExportWorker(
    db,
    {
      ...artifacts,
      upload: async () => {
        throw Error('storage unavailable');
      },
    },
    identity,
    async () => Buffer.from('test'),
  );
  assert.equal(
    await brokenStore.accept(await message(storageFailure)),
    'retry',
  );
  const late = await create();
  const lateArtifacts = {
    ...artifacts,
    upload: async () => {
      await db.execute('UPDATE document_export SET lease_token=? WHERE id=?', [
        randomUUID(),
        late.id,
      ]);
      return 'late-version';
    },
  };
  assert.equal(
    await new ExportWorker(db, lateArtifacts, identity, async () =>
      Buffer.from('test'),
    ).accept(await message(late)),
    'lease_lost',
  );
  assert(
    artifacts.removed.some(([id, v]) => id === late.id && v === 'late-version'),
  );
  await db.execute(
    'UPDATE document_export SET expires_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE id=?',
    [job.id],
  );
  assert.equal(await worker.accept(msg), 'expired');
  await worker.cleanupOnce();
  assert.deepEqual((await get(job)).snapshot, {});
  assert((await get(job)).cleaned_at);
  const publishJob = await create();
  let sent;
  const publisher = new DocumentOutboxPublisher(
    db,
    async (e) => {
      sent = e;
    },
    'document.export.requested',
  );
  assert.equal(await publisher.runOnce(publishJob.id), 'published');
  assert.equal(sent.payload.export_id, publishJob.id);
  assert.equal(await publisher.runOnce(publishJob.id), 'idle');
  const failedPublish = await create();
  assert.equal(
    await new DocumentOutboxPublisher(
      db,
      async () => {
        throw Error('SNS down');
      },
      'document.export.requested',
    ).runOnce(failedPublish.id),
    'retry',
  );
  console.log(
    'PASS worker concurrent duplicate/ACK, expired lease recovery, bounded retries, Identity outage/revocation, source edits, lease fencing, storage failure, cleanup, export Outbox publication',
  );

  if (process.env.EXPORT_TEST_S3 !== '1') return;
  assert(
    process.env.EXPORT_TEST_OUTPUT,
    'An output directory is required for actual download evidence',
  );
  enableRealStorage();
  const client = new S3Client({
    region: process.env.AWS_REGION,
    maxAttempts: 1,
  });
  const s3 = new S3Artifacts(client, process.env.DOCUMENT_EXPORT_BUCKET);
  await s3.verifyVersioning();
  const records = [];
  try {
    const report = {
      kind: 'lms_parent',
      version: 1,
      data: {
        period: {
          kind: 'd7',
          from: '2026-12-08T15:00:00.000Z',
          to: '2026-12-15T15:00:00.000Z',
        },
        refreshed_at: '2026-12-16T00:00:00.000Z',
        generated_at: '2026-12-16T00:00:00.000Z',
        learner: {
          user_id: 'fixture',
          name: '검증 학습자',
          events: 3,
          video_views: 1,
          quiz_attempts: 2,
          average_score: 95,
          progress: [
            {
              track_id: 'fixture-course',
              title: '테스트 강좌',
              progress: 80,
              completed: false,
            },
          ],
        },
        quizzes: [
          {
            title: '검증 퀴즈',
            track_title: '테스트 강좌',
            submitted_at: '2026-12-12T00:00:00.000Z',
            score: 95,
          },
        ],
        narrative: '검증용 합성 데이터입니다.',
      },
    };
    const reportId = randomUUID();
    await db.execute(
      'INSERT INTO document(id,dept_key,kind,status,title,author_user_id,author_name,body_blocks,report_data) VALUES(?,?,?,?,?,?,?,?,?)',
      [
        reportId,
        'service',
        'lms_parent',
        'confirmed',
        '학부모용 리포트 다운로드 검증',
        actor,
        'Test',
        JSON.stringify(body),
        JSON.stringify(report),
      ],
    );
    await mkdir(process.env.EXPORT_TEST_OUTPUT, { recursive: true });
    for (const format of ['pdf', 'csv']) {
      const item = await create(format, reportId);
      let rendered;
      const real = new ExportWorker(
        db,
        s3,
        identity,
        async (snapshot, kind) => {
          rendered = await renderExport(snapshot, kind);
          return rendered;
        },
      );
      assert.equal(await real.accept(await message(item)), 'ready');
      const view = await call(`exports/${item.id}`);
      assert.equal(view.status, 'ready');
      const download = await call(`exports/${item.id}/download`);
      const response = await fetch(download.url, {
        signal: AbortSignal.timeout(15000),
      });
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-disposition'), /attachment/);
      const downloaded = Buffer.from(await response.arrayBuffer());
      assert.deepEqual(downloaded, rendered);
      assert.equal(downloaded.length, view.size_bytes);
      if (format === 'pdf')
        assert.equal(downloaded.subarray(0, 5).toString(), '%PDF-');
      else {
        assert(downloaded.subarray(0, 3).equals(Buffer.from([239, 187, 191])));
        assert(downloaded.toString().includes('검증 학습자'));
        assert(downloaded.toString().includes('95'));
      }
      await writeFile(
        join(process.env.EXPORT_TEST_OUTPUT, `document.${format}`),
        downloaded,
      );
      const stored = await get(item);
      records.push({
        id: item.id,
        format,
        size: downloaded.length,
        sha256: createHash('sha256').update(downloaded).digest('hex'),
        version_id: stored.object_version_id,
      });
      assert.equal(await real.accept(await message(item)), 'duplicate');
      console.log(
        `PASS actual ${format.toUpperCase()} HTTP request → DB snapshot → Chromium/CSV worker → versioned S3 → signed HTTPS download (${downloaded.length} bytes)`,
      );
    }
    await writeFile(
      join(process.env.EXPORT_TEST_OUTPUT, 'artifacts.json'),
      JSON.stringify(records, null, 2),
    );
    // Retain synthetic evidence when the operator lacks DeleteObjectVersion. No real user content.
    console.log(
      'S3 synthetic artifacts retained for inspection; exact version cleanup requires s3:DeleteObjectVersion. No signed URLs logged.',
    );
  } finally {
    client.destroy();
  }
}
