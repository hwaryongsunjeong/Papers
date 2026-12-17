// Explicit opt-in: real MySQL, random-prefix tables only; no production documents or queues.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { database } from '@papers/server';
import {
  labReportStatusSchema,
  labReportStatusesSchema,
  documentChangedPayloadSchema,
} from '@papers/schemas';
import { LabReportReceiver } from '../dist/lab-reports/receiver.js';
import { LabReports } from '../dist/lab-reports/service.js';
import {
  LabReportController,
  InternalLabReportController,
} from '../dist/lab-reports/controller.js';
import { labFixture } from '../dist/lab-reports/fixture.js';
import { IdentityV2 } from '../dist/v2/identity.js';
import { DocumentErrors } from '../dist/v2/module.js';
const require = createRequire(import.meta.url),
  { NestFactory } = require('@nestjs/core'),
  { Module } = require('@nestjs/common');
assert.equal(process.env.LAB_REPORT_TEST_DB, '1');
const source = database('document'),
  prefix = 'test_' + randomUUID().replaceAll('-', '').slice(0, 10) + '_',
  names = new Set(),
  created = [];
let failOutbox = false,
  app,
  internalApp,
  identity,
  ailab;
const rewrite = (sql) =>
  sql.replace(/('(?:''|[^'])*')|\b\w+\b/g, (n, literal) =>
    !literal && names.has(n) ? prefix + n : n,
  );
const wrap = (target) =>
  new Proxy(target, {
    get(obj, key) {
      if (key === 'execute' || key === 'query')
        return (sql, args) => {
          if (failOutbox && sql.startsWith('INSERT INTO document_outbox'))
            throw Error('Injected Outbox failure');
          return obj[key](rewrite(sql), args);
        };
      if (key === 'getConnection')
        return async () => wrap(await obj.getConnection());
      const value = obj[key];
      return typeof value === 'function' ? value.bind(obj) : value;
    },
  });
const db = wrap(source),
  baseEvent = labFixture(),
  actorId = baseEvent.payload.created_by.id;
let actor = {
  id: actorId,
  name: 'LAB 검증 직원',
  role: 'STAFF',
  department_key: 'lab',
  is_active: true,
  must_change_password: false,
  login_id: 'lab@example.com',
  created_at: '2026-01-01T00:00:00Z',
  version: 1,
  notification_preferences: { review: true, comments: true },
};
let peopleDown = false,
  holdPeople = null,
  entered = null,
  sourceRequest = null;
const gateway = new IdentityV2(),
  receiver = new LabReportReceiver(db, gateway);
const fresh = () => {
  const e = labFixture();
  e.payload.created_by.id = actorId;
  return e;
};
const accept = (e) => receiver.accept(JSON.stringify(e));
const read = async (sql, args = []) => (await db.execute(sql, args))[0];
const state = async (e) =>
  (
    await read('SELECT * FROM document_lab_report WHERE request_id=?', [
      e.payload.request_id,
    ])
  )[0];
const count = async (table) =>
  Number((await read('SELECT COUNT(*) AS n FROM ' + table))[0].n);
const listen = (server) =>
  new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve('http://127.0.0.1:' + server.address().port),
    ),
  );
try {
  for (const file of [
    '001_documents.sql',
    '002_document_workflow.sql',
    '021_lab_reports.sql',
  ]) {
    const sql = await readFile(
      new URL('../migrations-v2/' + file, import.meta.url),
      'utf8',
    );
    for (const stmt of sql
      .replace(/^--.*$/gm, '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)) {
      const name = /CREATE TABLE (\w+)/.exec(stmt)?.[1];
      if (name) names.add(name);
      await db.query(stmt);
      if (name) created.push(name);
    }
  }
  identity = createServer(async (req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/internal/v2/users')) {
      if (peopleDown) {
        res.writeHead(503).end('{}');
        return;
      }
      if (holdPeople) {
        entered?.();
        await holdPeople;
      }
      res.end(JSON.stringify({ items: [actor] }));
      return;
    }
    if (req.headers.cookie !== 'session=test') {
      res.writeHead(401).end('{}');
      return;
    }
    res.end(JSON.stringify({ user: actor, csrf_token: 'x'.repeat(40) }));
  });
  const identityUrl = await listen(identity);
  process.env.IDENTITY_URL = identityUrl;
  process.env.IDENTITY_INTERNAL_URL = identityUrl;
  ailab = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.headers.cookie !== 'session=test' || !sourceRequest) {
      res.writeHead(404).end('{}');
      return;
    }
    if (req.url === '/v1/runs/current')
      res.end(
        JSON.stringify({
          run_id: sourceRequest.payload.lab_run_id,
          created_by: { id: actorId },
        }),
      );
    else if (req.url === `/v1/runs/${sourceRequest.payload.lab_run_id}/reports`)
      res.end(
        JSON.stringify({
          items: [
            {
              request_id: sourceRequest.payload.request_id,
              scope: sourceRequest.payload.scope,
            },
          ],
        }),
      );
    else res.writeHead(404).end('{}');
  });
  process.env.DOCUMENT_AILAB_URL = await listen(ailab);
  const service = new LabReports(gateway);
  await service.db.end();
  Object.defineProperty(service, 'db', { value: db });
  class TestModule {}
  Module({
    controllers: [LabReportController],
    providers: [{ provide: LabReports, useValue: service }],
  })(TestModule);
  class PrivateModule {}
  Module({
    controllers: [InternalLabReportController],
    providers: [{ provide: LabReports, useValue: service }],
  })(PrivateModule);
  app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalFilters(new DocumentErrors());
  await app.listen(0, '127.0.0.1');
  internalApp = await NestFactory.create(PrivateModule, { logger: false });
  internalApp.useGlobalFilters(new DocumentErrors());
  await internalApp.listen(0, '127.0.0.1');
  // Prevent test Nest contexts from closing the shared proxy pool twice.
  service.onModuleDestroy = () => {};
  const base = await app.getUrl(),
    internal = await internalApp.getUrl();
  process.env.WEB_ORIGIN = base;
  process.env.DOCUMENT_AILAB_TOKEN = 'a'.repeat(40);
  process.env.DOCUMENT_RAG_TOKEN = 'r'.repeat(40);
  process.env.DOCUMENT_INDEXER_TOKEN = 'i'.repeat(40);
  const api = (path, method = 'GET', body, headers = {}) =>
    fetch(base + path, {
      method,
      headers: {
        cookie: 'session=test',
        origin: base,
        'x-csrf-token': 'x'.repeat(40),
        'content-type': 'application/json',
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const get = (e) => api('/v2/lab-reports/' + e.payload.request_id);
  const cancel = (e) =>
    api('/v2/lab-reports/' + e.payload.request_id + '/cancel', 'POST');
  const privateStatus = (ids, token = 'a'.repeat(40), url = internal) =>
    fetch(url + '/internal/v2/lab-reports/status', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer ' + token,
      },
      body: JSON.stringify({ request_ids: ids }),
    });
  const success = fresh();
  const results = await Promise.all(
    Array.from({ length: 6 }, () => accept(success)),
  );
  assert.ok(results.includes('done'));
  assert.equal(await accept(success), 'done');
  assert.equal(await count('document'), 1);
  assert.equal(await count('document_status_history'), 1);
  assert.equal(await count('document_outbox'), 1);
  const doc = (await read('SELECT * FROM document'))[0];
  assert.equal(doc.status, 'confirmed');
  assert.equal(doc.dept_key, 'lab');
  assert.ok(doc.body_text.includes('테스트 답변'));
  assert.ok(doc.body_text.includes('모의 평가: 예'));
  const outbox = (await read('SELECT * FROM document_outbox'))[0];
  assert.equal(outbox.event_type, 'document.document.changed');
  documentChangedPayloadSchema.parse(
    typeof outbox.payload === 'string'
      ? JSON.parse(outbox.payload)
      : outbox.payload,
  );
  let response = await get(success);
  assert.equal(response.status, 200);
  assert.equal(
    labReportStatusSchema.parse(await response.json()).document_id,
    doc.id,
  );
  assert.equal((await cancel(success)).status, 409);
  const collision = structuredClone(success);
  collision.payload.report_data.models[0].metrics[0].value = 0.1;
  await assert.rejects(accept(collision));
  const anotherActor = structuredClone(success);
  anotherActor.event_id = randomUUID();
  anotherActor.payload.created_by.id = randomUUID();
  await assert.rejects(accept(anotherActor));
  const pending = fresh();
  sourceRequest = pending;
  assert.equal((await (await get(pending)).json()).status, 'pending');
  assert.equal((await cancel(pending)).status, 200);
  assert.equal(await accept(pending), 'done');
  assert.equal((await state(pending)).status, 'cancelled');
  assert.equal(await count('document'), 1);
  assert.equal((await get(fresh())).status, 404);
  assert.equal((await cancel(fresh())).status, 404);
  assert.equal(
    (
      await api('/v2/lab-reports/' + success.payload.request_id, 'GET', null, {
        cookie: '',
      })
    ).status,
    401,
  );
  actor = { ...actor, department_key: 'service' };
  assert.equal((await get(success)).status, 403);
  actor = { ...actor, department_key: 'lab', id: randomUUID() };
  assert.equal((await get(success)).status, 404);
  actor = { ...actor, id: actorId };
  assert.equal(
    (
      await api(
        '/v2/lab-reports/' + pending.payload.request_id + '/cancel',
        'POST',
        null,
        { 'x-csrf-token': '' },
      )
    ).status,
    403,
  );
  assert.equal(
    (await privateStatus([success.payload.request_id], '')).status,
    401,
  );
  assert.equal(
    (await privateStatus([success.payload.request_id], 'r'.repeat(40))).status,
    401,
  );
  assert.equal(
    (await privateStatus([success.payload.request_id], 'a'.repeat(40), base))
      .status,
    404,
  );
  response = await privateStatus([
    success.payload.request_id,
    pending.payload.request_id,
    randomUUID(),
  ]);
  assert.equal(response.status, 200);
  const statuses = labReportStatusesSchema.parse(await response.json());
  assert.deepEqual(
    statuses.items.map((i) => i.status),
    ['completed', 'cancelled', 'pending'],
  );
  assert.equal(statuses.statuses[success.payload.request_id], 'completed');
  assert.equal(
    (await privateStatus(Array.from({ length: 5 }, () => randomUUID()))).status,
    400,
  );
  const failed = fresh();
  peopleDown = true;
  assert.equal(await accept(failed), 'retry');
  assert.equal(await accept(failed), 'retry');
  assert.equal(await accept(failed), 'dead');
  assert.equal((await state(failed)).status, 'failed');
  assert.equal(await accept(failed), 'dead');
  peopleDown = false;
  const retry = structuredClone(failed);
  retry.event_id = randomUUID();
  retry.payload.report_data.generated_at = '2026-12-17T02:00:00.000Z';
  assert.equal(await accept(retry), 'done');
  assert.equal((await state(retry)).attempt_count, 4);
  assert.equal(await accept(failed), 'done');
  const rollback = fresh(),
    before = await count('document');
  failOutbox = true;
  assert.equal(await accept(rollback), 'retry');
  assert.equal(await count('document'), before);
  assert.equal((await state(rollback)).document_id, null);
  failOutbox = false;
  assert.equal(await accept(rollback), 'done');
  assert.equal(await count('document'), before + 1);
  const race = fresh();
  let release;
  holdPeople = new Promise((r) => {
    release = r;
  });
  const reached = new Promise((r) => {
    entered = r;
  });
  const work = accept(race);
  await reached;
  assert.equal((await (await get(race)).json()).status, 'processing');
  assert.equal((await cancel(race)).status, 200);
  release();
  assert.equal(await work, 'done');
  holdPeople = null;
  assert.equal((await state(race)).document_id, null);
  const denied = fresh();
  actor = { ...actor, is_active: false };
  assert.equal(await accept(denied), 'dead');
  assert.equal(
    (await state(denied)).last_error_code,
    'REPORT_AUTHOR_FORBIDDEN',
  );
  actor = { ...actor, is_active: true };
  const crash = fresh();
  peopleDown = true;
  await accept(crash);
  peopleDown = false;
  await db.execute(
    "UPDATE document_lab_report SET status='processing',lease_token=?,lease_until=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE request_id=?",
    [randomUUID(), crash.payload.request_id],
  );
  assert.equal(await accept(crash), 'done');
  const fenced = fresh(),
    countBeforeFence = await count('document');
  let unblock, signal;
  const gate = new Promise((resolve) => {
    unblock = resolve;
  });
  const started = new Promise((resolve) => {
    signal = resolve;
  });
  const slow = new LabReportReceiver(db, {
    people: async (ids) => {
      signal();
      await gate;
      return gateway.people(ids);
    },
  });
  const oldWorker = slow.accept(JSON.stringify(fenced));
  await started;
  await db.execute(
    'UPDATE document_lab_report SET lease_until=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE request_id=?',
    [fenced.payload.request_id],
  );
  assert.equal(await accept(fenced), 'done');
  unblock();
  assert.equal(await oldWorker, 'done');
  assert.equal(await count('document'), countBeforeFence + 1);
  const superseded = fresh();
  peopleDown = true;
  for (let i = 0; i < 3; i++) await accept(superseded);
  const replacement = structuredClone(superseded);
  replacement.event_id = randomUUID();
  assert.equal(await accept(replacement), 'retry');
  assert.equal(await accept(superseded), 'done');
  assert.equal((await state(replacement)).event_id, replacement.event_id);
  assert.equal((await state(replacement)).status, 'pending');
  peopleDown = false;
  assert.equal(await accept(replacement), 'done');
  const poisoned = fresh();
  poisoned.event_id = success.event_id;
  await assert.rejects(accept(poisoned));
  assert.equal(await state(poisoned), undefined);
  console.log(
    'PASS: real MySQL + Nest HTTP; producer schema, confirmed report/body/outbox, 6-way dedup, identity collision, status/auth/CSRF/internal boundary, pending cancellation, processing cancellation, 3-attempt failure/new-event retry, rollback and stale lease recovery',
  );
} finally {
  await app?.close();
  await internalApp?.close();
  await new Promise((r) => (identity ? identity.close(r) : r()));
  await new Promise((r) => (ailab ? ailab.close(r) : r()));
  for (const name of created.reverse())
    await source.query('DROP TABLE ' + prefix + name);
  await source.end();
  console.log('Isolated Lab report test tables cleaned');
}
