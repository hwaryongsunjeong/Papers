import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { DocumentExports } from '../dist/exports/service.js';
import { DocumentExportsController } from '../dist/exports/controller.js';
import { ExportWorker } from '../dist/exports/worker.js';
import { DocumentErrors } from '../dist/v2/module.js';
import { exportContentType } from '../dist/exports/storage.js';
const require = createRequire(import.meta.url),
  { NestFactory } = require('@nestjs/core'),
  { Module } = require('@nestjs/common');
export async function checkCourseReportExports(db, documents, identity, doc) {
  const objects = new Map();
  let uploads = 0;
  const artifacts = {
    upload: async (job, bytes) => {
      uploads++;
      const version = randomUUID();
      objects.set(job.id, { bytes, version });
      return version;
    },
    remove: async (job) => {
      objects.delete(job.id);
    },
  };
  const storage = {
    configuration: () => ({ bucket: 'test', region: 'test' }),
    download: async (job) => {
      const file = objects.get(job.id);
      assert.equal(file.version, job.object_version_id);
      assert.equal(file.bytes.length, job.size_bytes);
      return {
        url: 'https://files.example.invalid/' + job.id,
        expires_at: new Date(Date.now() + 60000).toISOString(),
        filename: `document-${job.id}.${job.format}`,
        content_type: exportContentType(job.format),
        size_bytes: job.size_bytes,
      };
    },
  };
  const service = new DocumentExports(identity, documents, storage);
  const worker = new ExportWorker(db, artifacts, {
    people: async () => [
      {
        id: doc.author.id,
        role: 'STAFF',
        department_key: 'service',
        is_active: true,
      },
    ],
  });
  class TestModule {}
  Module({
    controllers: [DocumentExportsController],
    providers: [{ provide: DocumentExports, useValue: service }],
  })(TestModule);
  const app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalFilters(new DocumentErrors());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  process.env.DOCUMENT_EXPORT_REQUESTS_ENABLED = 'true';
  async function call(path, body, role = 'staff') {
    const response = await fetch(base + '/v2/' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        cookie: role,
        origin: process.env.WEB_ORIGIN,
        'x-csrf-token': 'x'.repeat(40),
        'content-type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: await response.json() };
  }
  try {
    const blocked = await call('documents/' + doc.id + '/exports', {
      format: 'pdf',
      expected_version: doc.version,
      request_id: randomUUID(),
    });
    assert.equal(blocked.status, 409);
    const approved = await documents.transition(
      {
        headers: {
          cookie: 'lead',
          origin: process.env.WEB_ORIGIN,
          'x-csrf-token': 'x'.repeat(40),
        },
        method: 'POST',
        get: (key) =>
          key === 'origin' ? process.env.WEB_ORIGIN : 'x'.repeat(40),
      },
      doc.id,
      'approve',
      { version: doc.version },
    );
    for (const format of ['csv', 'pdf']) {
      const request = {
        format,
        expected_version: approved.version,
        request_id: randomUUID(),
      };
      assert.equal(
        (await call(`documents/${doc.id}/exports`, request, 'lab')).status,
        404,
      );
      const created = await call(`documents/${doc.id}/exports`, request);
      assert.equal(created.status, 202);
      const job = created.data;
      assert.equal(
        (await call(`documents/${doc.id}/exports`, request)).data.id,
        job.id,
      );
      assert.equal((await call(`exports/${job.id}/download`)).status, 409);
      const [[outbox]] = await db.query(
        'SELECT * FROM document_outbox WHERE event_id=?',
        [job.id],
      );
      const body = JSON.stringify({
        event_id: job.id,
        type: outbox.event_type,
        version: 1,
        producer: 'document',
        occurred_at: new Date().toISOString(),
        payload:
          typeof outbox.payload === 'string'
            ? JSON.parse(outbox.payload)
            : outbox.payload,
      });
      // Current aggregate already changed in the parent test; only the saved document/job is used.
      assert.equal(await worker.accept(body), 'ready');
      assert.equal(await worker.accept(body), 'duplicate');
      const ready = await call(`exports/${job.id}`);
      assert.equal(ready.data.status, 'ready');
      assert.equal(
        (await call(`exports/${job.id}/download`, undefined, 'other')).status,
        404,
      );
      const download = await call(`exports/${job.id}/download`);
      assert.equal(download.status, 200);
      assert.equal(download.data.content_type, exportContentType(format));
      const bytes = objects.get(job.id).bytes;
      assert.equal(download.data.size_bytes, bytes.length);
      if (format === 'csv') {
        assert(bytes.subarray(0, 3).equals(Buffer.from([239, 187, 191])));
        assert(bytes.includes(Buffer.from('검증 강좌 t1')));
        assert(!bytes.includes(Buffer.from('집계 후 변경')));
        assert(bytes.includes(Buffer.from('보기별 응답')));
      } else assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
      if (process.env.COURSE_EXPORT_OUTPUT) {
        await mkdir(process.env.COURSE_EXPORT_OUTPUT, { recursive: true });
        await writeFile(
          join(process.env.COURSE_EXPORT_OUTPUT, 'course.' + format),
          bytes,
        );
      }
    }
    assert.equal(uploads, 2);
    await db.query('UPDATE document SET report_data=? WHERE id=?', [
      JSON.stringify({ kind: 'lms_course', version: 99, data: {} }),
      doc.id,
    ]);
    const invalid = await call(`documents/${doc.id}/exports`, {
      format: 'csv',
      expected_version: approved.version,
      request_id: randomUUID(),
    });
    assert.equal(invalid.status, 422);
    await db.query('UPDATE document SET report_data=? WHERE id=?', [
      JSON.stringify(doc.report_data),
      doc.id,
    ]);
    console.log(
      'PASS confirmed course report → CSV/PDF request/Outbox/worker/ready/download metadata; real Chromium and UTF-8 CSV bytes, pinned snapshot, duplicate delivery once, owner/department checks and legacy CSV rejection; storage is an in-memory double',
    );
  } finally {
    await app.close();
  }
}
