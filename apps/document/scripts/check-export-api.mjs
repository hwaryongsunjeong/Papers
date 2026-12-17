// Real Nest HTTP + real MySQL in a disposable local database; Identity/S3 are explicit doubles.
// Reads the local container password only into process memory, never prints or persists it.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { database } from '@papers/server';
import {
  documentExportSchema,
  documentExportDownloadSchema,
} from '@papers/schemas';
import { DocumentExportsController } from '../dist/exports/controller.js';
import { DocumentExports } from '../dist/exports/service.js';
import { IdentityV2 } from '../dist/v2/identity.js';
import { DocumentErrors } from '../dist/v2/module.js';
import { ExportStorage } from '../dist/exports/storage.js';
import { checkExportWorker } from './check-export-worker.mjs';

const local = process.env.EXPORT_TEST_LOCAL_DOCKER === '1';
if (!local && process.env.EXPORT_TEST_DB !== '1')
  throw Error(
    'Set EXPORT_TEST_LOCAL_DOCKER=1 or EXPORT_TEST_DB=1 with Document DB environment',
  );
const require = createRequire(import.meta.url);
const { createPool } = createRequire(require.resolve('@papers/server'))(
  'mysql2/promise',
);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const prefix =
  'test_export_' + randomUUID().replaceAll('-', '').slice(0, 12) + '_';
const schema = prefix + 'db';
let admin, password;
if (local) {
  const [container] = JSON.parse(
    execFileSync('docker', ['inspect', 'paperbird-local-mysql'], {
      encoding: 'utf8',
    }),
  );
  password = container.Config.Env.find((v) =>
    v.startsWith('MYSQL_ROOT_PASSWORD='),
  )?.slice('MYSQL_ROOT_PASSWORD='.length);
  assert(password, 'Local database test credential unavailable');
  admin = createPool({
    host: '127.0.0.1',
    port: 33071,
    user: 'root',
    password,
    connectTimeout: 5000,
    allowPublicKeyRetrieval: true,
  });
}
const tables = [];
let useRealStorage = false;
const realStorage = new ExportStorage();
let db,
  app,
  identity,
  created = false,
  outboxFailure = false,
  identityUnavailable = false,
  storageCalls = 0,
  afterStorage;
const actor = randomUUID(),
  other = randomUUID(),
  sourceId = randomUUID();
const wrap = (target) =>
  new Proxy(target, {
    get(obj, key) {
      if (key === 'execute' || key === 'query')
        return (sql, args) => {
          if (outboxFailure && sql.startsWith('INSERT INTO document_outbox'))
            throw Error('Injected Outbox failure');
          return obj[key](
            sql.replace(
              /(?<![\w.])(document_export|document_outbox|document)(?![\w.])/g,
              (name) => prefix + name,
            ),
            args,
          );
        };
      if (key === 'getConnection')
        return async () => wrap(await obj.getConnection());
      const value = obj[key];
      return typeof value === 'function' ? value.bind(obj) : value;
    },
  });
try {
  if (local) {
    await admin.query(`CREATE DATABASE ${schema}`);
    created = true;
    Object.assign(process.env, {
      DOCUMENT_DB_HOST: '127.0.0.1',
      DOCUMENT_DB_PORT: '33071',
      DOCUMENT_DB_USER: 'root',
      DOCUMENT_DB_PASSWORD: password,
      DOCUMENT_DB_NAME: schema,
    });
  }
  Object.assign(process.env, {
    WEB_ORIGIN: 'http://localhost:3000',
    DOCUMENT_EXPORT_REQUESTS_ENABLED: 'true',
  });
  db = wrap(database('document'));
  if (process.env.DOCUMENT_DB_TUNNEL_PORT) {
    const [tls] = await db.query("SHOW SESSION STATUS LIKE 'Ssl_cipher'");
    assert(tls[0]?.Value, 'RDS verification requires TLS');
  }
  const ddl = await readFile(
    new URL('../migrations-v2/001_documents.sql', import.meta.url),
    'utf8',
  );
  await db.query(ddl.slice(0, ddl.indexOf(';')));
  tables.push('document');
  await db.query(
    ddl.slice(ddl.indexOf('CREATE TABLE document_outbox')).split(';')[0],
  );
  tables.push('document_outbox');
  const exportDdl = await readFile(
    new URL('../migrations-v2/015_document_exports.sql', import.meta.url),
    'utf8',
  );
  await db.query(exportDdl);
  tables.push('document_export');
  await db.query(
    await readFile(
      new URL(
        '../migrations-v2/016_document_export_worker.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  await db.query(
    await readFile(
      new URL(
        '../migrations-v2/009_document_outbox_delivery.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  await db.execute(
    'INSERT INTO document(id,dept_key,title,author_user_id,author_name,body_blocks) VALUES(?,?,?,?,?,?)',
    [
      sourceId,
      'service',
      'Snapshot title',
      actor,
      'Test',
      JSON.stringify({ version: 1, sections: [] }),
    ],
  );
  identity = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    const who = req.headers.cookie;
    if (!who || identityUnavailable) {
      res.writeHead(identityUnavailable ? 503 : 401);
      res.end('{}');
      return;
    }
    res.end(
      JSON.stringify({
        user: {
          id: who === 'other' ? other : actor,
          login_id: 'test@example.invalid',
          name: 'Test',
          is_active: who !== 'inactive',
          must_change_password: who === 'password',
          created_at: '2026-01-01T00:00:00Z',
          version: 1,
          role: who === 'admin' ? 'ADMIN' : 'STAFF',
          department_key:
            who === 'admin' ? null : who === 'lab' ? 'lab' : 'service',
        },
        csrf_token: 'x'.repeat(40),
      }),
    );
  });
  await new Promise((r) => identity.listen(0, '127.0.0.1', r));
  process.env.IDENTITY_URL = 'http://127.0.0.1:' + identity.address().port;
  const storage = {
    configuration: () => ({}),
    download: async (input) => {
      if (useRealStorage) return realStorage.download(input);
      storageCalls++;
      if (afterStorage) await afterStorage();
      return {
        url: 'https://private.example.test/signed',
        expires_at: new Date(Date.now() + 30000).toISOString(),
        filename: `document-${input.id}.${input.format}`,
        content_type:
          input.format === 'pdf'
            ? 'application/pdf'
            : 'text/csv; charset=utf-8',
        size_bytes: input.size_bytes,
      };
    },
  };
  const service = new DocumentExports(new IdentityV2(), { db }, storage);
  class TestModule {}
  Module({
    controllers: [DocumentExportsController],
    providers: [{ provide: DocumentExports, useValue: service }],
  })(TestModule);
  app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalFilters(new DocumentErrors());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const call = async (
    path,
    {
      method = 'GET',
      body,
      who = 'staff',
      csrf = true,
      origin = 'http://localhost:3000',
      status = 200,
    } = {},
  ) => {
    const res = await fetch(base + '/v2/' + path, {
      method,
      headers: {
        ...(who ? { cookie: who } : {}),
        Origin: origin,
        ...(csrf ? { 'x-csrf-token': 'x'.repeat(40) } : {}),
        'Content-Type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await res.json();
    assert.equal(res.status, status, JSON.stringify({ path, result }));
    if (status < 300)
      assert.match(res.headers.get('cache-control'), /no-store/);
    return result;
  };
  const path = `documents/${sourceId}/exports`;
  const request = {
    request_id: randomUUID(),
    format: 'pdf',
    expected_version: 1,
  };
  for (const [who, status] of [
    ['', 401],
    ['lab', 404],
    ['admin', 404],
    ['inactive', 401],
    ['password', 403],
  ])
    await call(path, { method: 'POST', body: request, who, status });
  await call(path, { method: 'POST', body: request, csrf: false, status: 403 });
  await call(path, {
    method: 'POST',
    body: request,
    origin: 'https://evil.invalid',
    status: 403,
  });
  await call(path, {
    method: 'POST',
    body: { ...request, object_key: 'other' },
    status: 400,
  });
  await call(path, {
    method: 'POST',
    body: { ...request, expected_version: 2 },
    status: 409,
  });
  await call(path, {
    method: 'POST',
    body: { ...request, format: 'csv' },
    status: 422,
  });
  process.env.DOCUMENT_EXPORT_REQUESTS_ENABLED = 'false';
  await call(path, { method: 'POST', body: request, status: 503 });
  process.env.DOCUMENT_EXPORT_REQUESTS_ENABLED = 'true';
  const jobs = await Promise.all(
    Array.from({ length: 6 }, () =>
      call(path, { method: 'POST', body: request, status: 202 }),
    ),
  );
  const job = documentExportSchema.parse(jobs[0]);
  assert.equal(new Set(jobs.map((x) => x.id)).size, 1);
  const [[counts]] = await db.query(
    'SELECT (SELECT COUNT(*) FROM document_export) AS jobs,(SELECT COUNT(*) FROM document_outbox) AS events',
  );
  assert.deepEqual([counts.jobs, counts.events], [1, 1]);
  const [[event]] = await db.query('SELECT * FROM document_outbox');
  assert.equal(event.event_type, 'document.export.requested');
  assert.equal(Object.hasOwn(event.payload, 'body'), false);
  const route = `exports/${job.id}`;
  await call(route, { who: 'other', status: 404 });
  await call(route, { who: 'lab', status: 404 });
  await call(route + '/download', { status: 409 });
  assert.equal(storageCalls, 0);
  const csvId = randomUUID();
  await db.execute(
    'INSERT INTO document(id,dept_key,kind,status,title,author_user_id,author_name,report_data) VALUES(?,?,?,?,?,?,?,?)',
    [
      csvId,
      'service',
      'lms_summary',
      'confirmed',
      'Report',
      actor,
      'Test',
      '{}',
    ],
  );
  await call(`documents/${csvId}/exports`, {
    method: 'POST',
    body: { ...request, format: 'csv' },
    status: 409,
  });
  await call(`documents/${csvId}/exports`, {
    method: 'POST',
    body: { ...request, request_id: randomUUID(), format: 'csv' },
    who: 'admin',
    status: 202,
  });
  outboxFailure = true;
  const retry = { ...request, request_id: randomUUID() };
  await call(path, { method: 'POST', body: retry, status: 503 });
  outboxFailure = false;
  const [[rolled]] = await db.query(
    'SELECT COUNT(*) AS n FROM document_export WHERE request_id=?',
    [retry.request_id],
  );
  assert.equal(rolled.n, 0);
  await call(path, { method: 'POST', body: retry, status: 202 });
  console.log(
    'PASS HTTP auth/CSRF/roles, schemas, version/format guards, concurrent idempotency and Outbox rollback',
  );
  await db.execute(
    "UPDATE document_export SET status='processing' WHERE id=?",
    [job.id],
  );
  assert.equal((await call(route)).status, 'processing');
  await db.execute(
    "UPDATE document_export SET status='failed',error_code='RENDER_FAILED' WHERE id=?",
    [job.id],
  );
  assert.equal((await call(route)).error_code, 'RENDER_FAILED');
  await call(route + '/download', { status: 409 });
  await assert.rejects(
    db.execute(
      "UPDATE document_export SET status='ready',error_code=NULL WHERE id=?",
      [job.id],
    ),
  );
  await db.execute(
    "UPDATE document_export SET status='ready',error_code=NULL,size_bytes=40,object_version_id='immutable-v1' WHERE id=?",
    [job.id],
  );
  const ready = await call(route);
  assert.equal(ready.status, 'ready');
  assert.equal('snapshot' in ready, false);
  assert.equal('object_version_id' in ready, false);
  documentExportDownloadSchema.parse(await call(route + '/download'));
  await call(route + '/download', { who: 'other', status: 404 });
  await db.execute('UPDATE document SET version=2,title=? WHERE id=?', [
    'Changed title',
    sourceId,
  ]);
  await call(route + '/download', { status: 409 });
  const [[snapshot]] = await db.query(
    'SELECT snapshot FROM document_export WHERE id=?',
    [job.id],
  );
  assert.equal(snapshot.snapshot.title, 'Snapshot title');
  await db.execute('UPDATE document SET version=1 WHERE id=?', [sourceId]);
  afterStorage = async () => {
    await db.execute(
      'UPDATE document SET deleted_at=UTC_TIMESTAMP(3) WHERE id=?',
      [sourceId],
    );
  };
  await call(route + '/download', { status: 404 });
  afterStorage = undefined;
  await db.execute('UPDATE document SET deleted_at=NULL WHERE id=?', [
    sourceId,
  ]);
  afterStorage = async () => {
    identityUnavailable = true;
  };
  await call(route + '/download', { status: 503 });
  afterStorage = undefined;
  identityUnavailable = false;
  await db.execute(
    'UPDATE document_export SET expires_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE id=?',
    [job.id],
  );
  assert.equal((await call(route)).status, 'expired');
  await call(route + '/download', { status: 410 });
  console.log(
    'PASS processing/failed/ready/expired states, requester isolation, immutable snapshot, source changes/deletion, post-storage permission recheck',
  );
  await checkExportWorker({
    db,
    call,
    actor,
    sourceId,
    enableRealStorage: () => {
      useRealStorage = true;
    },
  });
} finally {
  realStorage.onModuleDestroy();
  await app?.close();
  if (identity) await new Promise((r) => identity.close(r));
  outboxFailure = false;
  if (db)
    for (const table of tables.reverse()) await db.query(`DROP TABLE ${table}`);
  await db?.end();
  if (created) await admin.query(`DROP DATABASE ${schema}`);
  await admin?.end();
}
console.log(
  'PASS isolated test tables removed; no application tables or migration history changed; S3 mode reports its synthetic artifacts separately',
);
