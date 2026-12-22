// Actual Nest HTTP/MySQL, isolated tables only. Identity is a stub; no mail is sent.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { database } from '@papers/server';
import { migrationStatements } from '@papers/server/dist/migration-sql.js';
import {
  parentMailSchema,
  parentMailHistoryResponseSchema,
  parentMailsResponseSchema,
  parentMailRequestedEventSchema,
  parentMailCancelledEventSchema,
} from '@papers/schemas';
import { ParentMail } from '../dist/parent-mail/service.js';
import { ParentMailController } from '../dist/parent-mail/controller.js';
import { IdentityV2 } from '../dist/v2/identity.js';
import { DocumentErrors } from '../dist/v2/module.js';
import { checkParentMailWorker } from './check-parent-mail-worker.mjs';
if (process.env.PARENT_MAIL_TEST_DB !== '1')
  throw Error(
    'Explicit PARENT_MAIL_TEST_DB=1 with Document DB environment required',
  );
const require = createRequire(import.meta.url),
  { NestFactory } = require('@nestjs/core'),
  { Module } = require('@nestjs/common');
const prefix = 'tm_' + randomUUID().replaceAll('-', '').slice(0, 12) + '_';
let outboxFailure = false,
  historyFailure = false,
  app,
  identity,
  identityUnavailable = false;
const tables = [];
let loseBarrierCommit = false,
  failSentWrite = false;
const lostCommits = new WeakSet();
const wrap = (target) =>
  new Proxy(target, {
    get(obj, key) {
      if (key === 'execute' || key === 'query')
        return (sql, args) => {
          if (loseBarrierCommit && sql.includes('SET send_started_at=')) {
            loseBarrierCommit = false;
            lostCommits.add(obj);
          }
          if (failSentWrite && sql.includes("SET status='sent'")) {
            failSentWrite = false;
            throw Error('Injected post-send DB failure');
          }
          if (outboxFailure && sql.startsWith('INSERT INTO document_outbox'))
            throw Error('Injected Outbox failure');
          if (
            historyFailure &&
            sql.startsWith('INSERT INTO document_parent_mail_history')
          )
            throw Error('Injected history failure');
          return obj[key](
            sql.replace(
              /(?<![\w.])(document_parent_mail_delivery_event|document_parent_mail_history|document_parent_mail|document_lms_reference|document_outbox|document)(?![\w.])/g,
              (name) => prefix + name,
            ),
            args,
          );
        };
      if (key === 'commit')
        return async () => {
          const result = await obj.commit();
          if (lostCommits.delete(obj))
            throw Error('Injected lost commit response');
          return result;
        };
      if (key === 'getConnection')
        return async () => wrap(await obj.getConnection());
      const value = obj[key];
      return typeof value === 'function' ? value.bind(obj) : value;
    },
  });
const db = wrap(database('document'));
const actor = randomUUID(),
  other = randomUUID(),
  lead = randomUUID();
const learner = {
  kind: 'learner',
  user_id: 'test-learner',
  name: '검증 학습자',
  guardian_email: 'parent@example.invalid',
  consent: {
    granted: true,
    version: 1,
    updated_at: '2026-12-17T00:00:00.000Z',
  },
};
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
      user_id: learner.user_id,
      name: learner.name,
      events: 3,
      video_views: 1,
      quiz_attempts: 2,
      average_score: 95,
      progress: [],
    },
    quizzes: [],
    narrative: '검증용 합성 데이터',
  },
};
const makeDocument = async ({
  kind = 'lms_parent',
  status = 'confirmed',
  dept = 'service',
  data = report,
} = {}) => {
  const id = randomUUID();
  await db.execute(
    'INSERT INTO document(id,dept_key,kind,status,title,author_user_id,author_name,report_data) VALUES(?,?,?,?,?,?,?,?)',
    [
      id,
      dept,
      kind,
      status,
      '검증용 학부모 보고서',
      actor,
      '직원',
      JSON.stringify(data),
    ],
  );
  return id;
};
try {
  if (process.env.DOCUMENT_DB_TUNNEL_PORT) {
    const [tls] = await db.query("SHOW SESSION STATUS LIKE 'Ssl_cipher'");
    assert(tls[0]?.Value);
  }
  const source = await readFile(
    new URL('../migrations-v2/001_documents.sql', import.meta.url),
    'utf8',
  );
  await db.query(source.slice(0, source.indexOf(';')));
  tables.push('document');
  await db.query(
    source.slice(source.indexOf('CREATE TABLE document_outbox')).split(';')[0],
  );
  tables.push('document_outbox');
  await db.query(
    await readFile(
      new URL('../migrations-v2/007_lms_reference.sql', import.meta.url),
      'utf8',
    ),
  );
  tables.push('document_lms_reference');
  for (const sql of migrationStatements(
    await readFile(
      new URL('../migrations-v2/017_document_parent_mail.sql', import.meta.url),
      'utf8',
    ),
  )) {
    await db.query(sql);
    tables.push(
      sql.includes('CREATE TABLE document_parent_mail_history')
        ? 'document_parent_mail_history'
        : 'document_parent_mail',
    );
  }
  for (const migration of [
    '009_document_outbox_delivery.sql',
    '018_document_parent_mail_worker.sql',
  ])
    await db.query(
      await readFile(
        new URL('../migrations-v2/' + migration, import.meta.url),
        'utf8',
      ),
    );
  for (const sql of migrationStatements(
    await readFile(
      new URL(
        '../migrations-v2/022_document_parent_mail_delivery.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  ))
    await db.query(sql);
  tables.push('document_parent_mail_delivery_event');
  await db.execute(
    'INSERT INTO document_lms_reference(entity_kind,entity_id,revision,payload,source_hash,occurred_at) VALUES(?,?,1,?,?,UTC_TIMESTAMP(3))',
    ['learner', learner.user_id, JSON.stringify(learner), 'x'.repeat(64)],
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
          id: who === 'other' ? other : who === 'lead' ? lead : actor,
          login_id: 'test@example.invalid',
          name: '검증 직원',
          is_active: who !== 'inactive',
          must_change_password: who === 'password',
          created_at: '2026-01-01T00:00:00Z',
          version: 1,
          role: who === 'admin' ? 'ADMIN' : who === 'lead' ? 'LEAD' : 'STAFF',
          department_key:
            who === 'admin' ? null : who === 'lab' ? 'lab' : 'service',
        },
        csrf_token: 'x'.repeat(40),
      }),
    );
  });
  await new Promise((r) => identity.listen(0, '127.0.0.1', r));
  process.env.IDENTITY_URL = 'http://127.0.0.1:' + identity.address().port;
  process.env.WEB_ORIGIN = 'http://localhost:3000';
  process.env.DOCUMENT_PARENT_MAIL_REQUESTS_ENABLED = 'true';
  class TestModule {}
  Module({
    controllers: [ParentMailController],
    providers: [
      {
        provide: ParentMail,
        useValue: new ParentMail(new IdentityV2(), { db }),
      },
    ],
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
    const response = await fetch(base + '/v2/' + path, {
      method,
      headers: {
        ...(who ? { cookie: who } : {}),
        Origin: origin,
        ...(csrf ? { 'x-csrf-token': 'x'.repeat(40) } : {}),
        'Content-Type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await response.json();
    assert.equal(response.status, status, JSON.stringify({ path, data }));
    if (status < 300)
      assert.match(response.headers.get('cache-control'), /no-store/);
    return data;
  };
  const doc = await makeDocument(),
    path = `documents/${doc}/parent-mails`;
  const input = {
    request_id: randomUUID(),
    expected_version: 1,
    expected_recipient_revision: 1,
  };
  const create = (documentId, body = {}, options = {}) =>
    call(`documents/${documentId}/parent-mails`, {
      method: 'POST',
      body: { ...input, request_id: randomUUID(), ...body },
      status: 202,
      ...options,
    });
  const cancel = (job, options = {}) =>
    call(`parent-mails/${job.id}/cancel`, {
      method: 'POST',
      body: { expected_version: job.version },
      ...options,
    });
  const counts = async () => {
    const [[r]] = await db.query(
      'SELECT (SELECT COUNT(*) FROM document_parent_mail) AS jobs,(SELECT COUNT(*) FROM document_parent_mail_history) AS history,(SELECT COUNT(*) FROM document_outbox) AS outbox',
    );
    return r;
  };
  for (const [who, status] of [
    ['', 401],
    ['admin', 403],
    ['lab', 403],
    ['inactive', 403],
    ['password', 403],
  ])
    await call(path + '/preview', { who, status });
  identityUnavailable = true;
  await call(path + '/preview', { status: 503 });
  identityUnavailable = false;
  await call('documents/not-a-uuid/parent-mails', { status: 400 });
  await call(`documents/${randomUUID()}/parent-mails/preview`, { status: 404 });
  for (const options of [{ kind: 'general' }, { status: 'draft' }])
    await call(
      `documents/${await makeDocument(options)}/parent-mails/preview`,
      { status: 422 },
    );
  await call(
    `documents/${await makeDocument({ dept: 'lab' })}/parent-mails/preview`,
    { status: 404 },
  );
  await call(
    `documents/${await makeDocument({ data: {} })}/parent-mails/preview`,
    { status: 503 },
  );
  const preview = await call(path + '/preview');
  assert.equal(preview.guardian_email, learner.guardian_email);
  assert.equal(preview.consent.granted, true);
  process.env.DOCUMENT_PARENT_MAIL_REQUESTS_ENABLED = 'false';
  assert.equal((await call(path + '/preview')).requests_enabled, false);
  await create(doc, {}, { status: 503 });
  process.env.DOCUMENT_PARENT_MAIL_REQUESTS_ENABLED = 'true';
  for (const status of ['review', 'rejected']) {
    const pendingId = await makeDocument({ status });
    await call('documents/' + pendingId + '/parent-mails/preview', {
      status: 422,
    });
    await create(pendingId, {}, { status: 422 });
  }
  for (const body of [
    { guardian_email: 'other@example.com' },
    { learner_user_id: 'other' },
    { subject: 'tamper' },
    { expected_version: 0 },
  ])
    await create(doc, body, { status: 400 });
  await create(doc, {}, { csrf: false, status: 403 });
  await create(doc, {}, { origin: 'https://evil.invalid', status: 403 });
  await create(doc, { expected_version: 2 }, { status: 409 });
  await create(doc, { expected_recipient_revision: 2 }, { status: 409 });
  for (const date of [
    new Date(Date.now() - 60000),
    new Date(Date.now() + 31 * 86400000),
  ])
    await create(doc, { scheduled_at: date.toISOString() }, { status: 422 });
  await db.execute('UPDATE document_lms_reference SET payload=?', [
    JSON.stringify({
      ...learner,
      consent: { ...learner.consent, granted: false },
    }),
  ]);
  assert.equal((await call(path + '/preview')).consent.granted, false);
  assert.equal((await create(doc, {}, { status: 409 })).code, 'CONSENT_DENIED');
  await db.execute("UPDATE document_lms_reference SET payload='{}'");
  assert.equal(
    (await create(doc, {}, { status: 503 })).code,
    'CONSENT_UNAVAILABLE',
  );
  await db.execute('UPDATE document_lms_reference SET payload=?', [
    JSON.stringify(learner),
  ]);
  assert.deepEqual(await counts(), { jobs: 0, history: 0, outbox: 0 });
  const results = await Promise.all(
    Array.from({ length: 6 }, () => create(doc, input)),
  );
  const job = parentMailSchema.parse(results[0]);
  assert.equal(job.status, 'queued');
  assert.equal(new Set(results.map((r) => r.id)).size, 1);
  assert.deepEqual(await counts(), { jobs: 1, history: 1, outbox: 1 });
  const wire = JSON.stringify(job);
  assert(!wire.includes(learner.guardian_email));
  assert(!wire.includes('snapshot'));
  assert.equal(job.recipient_email_masked, 'p***@example.invalid');
  assert.equal(
    (await create(doc, {}, { who: 'other', status: 409 })).code,
    'MAIL_ALREADY_REQUESTED',
  );
  await create(
    doc,
    { ...input, scheduled_at: new Date(Date.now() + 86400000).toISOString() },
    { status: 409 },
  );
  await create(await makeDocument(), input, { status: 409 });
  const [[event]] = await db.query(
    'SELECT * FROM document_outbox WHERE aggregate_id=?',
    [job.id],
  );
  parentMailRequestedEventSchema.parse({
    event_id: event.event_id,
    type: event.event_type,
    version: 1,
    producer: 'document',
    occurred_at: new Date(
      event.occurred_at.replace(' ', 'T') + 'Z',
    ).toISOString(),
    payload: event.payload,
  });
  assert(!JSON.stringify(event.payload).includes('email'));
  assert.equal(
    (await call(`parent-mails/${job.id}`, { who: 'other' })).can_cancel,
    false,
  );
  await cancel(job, { who: 'other', status: 403 });
  await cancel(job, { body: { expected_version: 99 }, status: 409 });
  outboxFailure = true;
  await cancel(job, { status: 503 });
  outboxFailure = false;
  assert.equal((await call(`parent-mails/${job.id}`)).status, 'queued');
  assert.deepEqual(await counts(), { jobs: 1, history: 1, outbox: 1 });
  const cancelled = await Promise.all([
    cancel(job),
    cancel(job, { who: 'lead' }),
  ]);
  assert(cancelled.every((r) => r.status === 'cancelled' && r.version === 2));
  assert.deepEqual(await counts(), { jobs: 1, history: 2, outbox: 2 });
  await cancel(job);
  assert.deepEqual(await counts(), { jobs: 1, history: 2, outbox: 2 });
  assert.equal((await create(doc, input)).status, 'cancelled');
  const history1 = parentMailHistoryResponseSchema.parse(
    await call(`parent-mails/${job.id}/history?limit=1`),
  );
  assert.equal(history1.items[0].action, 'cancelled');
  assert(history1.next_cursor);
  const history2 = await call(
    `parent-mails/${job.id}/history?limit=1&cursor=${history1.next_cursor}`,
  );
  assert.equal(history2.items[0].action, 'requested');
  assert.equal(history2.next_cursor, null);
  console.log(
    'PASS shared schemas, role/CSRF/origin, report/consent guards, schedule limits, concurrent idempotency, cancellation rollback/duplicate, privacy and history',
  );
  const scheduledAt = new Date(Date.now() + 3600000).toISOString(),
    reserved = await create(doc, { scheduled_at: scheduledAt });
  assert.equal(reserved.status, 'scheduled');
  assert.equal(reserved.scheduled_at, scheduledAt);
  const list1 = parentMailsResponseSchema.parse(await call(path + '?limit=1'));
  assert(list1.next_cursor);
  const list2 = await call(path + '?limit=1&cursor=' + list1.next_cursor);
  assert.notEqual(list1.items[0].id, list2.items[0].id);
  assert.equal(list2.next_cursor, null);
  await call(path + '?status=queued&cursor=' + list1.next_cursor, {
    status: 400,
  });
  await call(
    `parent-mails/${reserved.id}/history?cursor=${history1.next_cursor}`,
    { status: 400 },
  );
  await call(path + '?cursor=invalid', { status: 400 });
  await call(path + '?limit=1000', { status: 400 });
  await call(`parent-mails/${job.id}/history?cursor=invalid`, { status: 400 });
  const before = await counts();
  const failDoc = await makeDocument();
  for (const failure of ['outbox', 'history']) {
    outboxFailure = failure === 'outbox';
    historyFailure = failure === 'history';
    await create(failDoc, {}, { status: 503 });
    outboxFailure = false;
    historyFailure = false;
    assert.deepEqual(await counts(), before);
  }
  const raceDoc = await makeDocument(),
    race = await create(raceDoc, { scheduled_at: scheduledAt });
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute('SELECT id FROM document WHERE id=? FOR UPDATE', [
      raceDoc,
    ]);
    await connection.execute(
      'SELECT id FROM document_parent_mail WHERE id=? FOR UPDATE',
      [race.id],
    );
    await connection.execute(
      "UPDATE document_parent_mail SET status='processing',version=2 WHERE id=?",
      [race.id],
    );
    const cancellation = cancel(race, {
      body: { expected_version: 2 },
      status: 409,
    });
    await connection.commit();
    assert.equal((await cancellation).code, 'MAIL_NOT_CANCELLABLE');
  } finally {
    connection.release();
  }
  assert.equal((await call(`parent-mails/${race.id}`)).status, 'processing');
  const [[snapshot]] = await db.query(
    'SELECT snapshot FROM document_parent_mail WHERE id=?',
    [reserved.id],
  );
  assert.equal(
    snapshot.snapshot.report_data.data.learner.user_id,
    learner.user_id,
  );
  await db.execute(
    'UPDATE document SET deleted_at=UTC_TIMESTAMP(3) WHERE id=?',
    [doc],
  );
  await create(doc, {}, { status: 404 });
  assert.equal((await call(`parent-mails/${reserved.id}`)).status, 'scheduled');
  process.env.DOCUMENT_PARENT_MAIL_REQUESTS_ENABLED = 'false';
  await cancel(reserved, { who: 'lead' });
  process.env.DOCUMENT_PARENT_MAIL_REQUESTS_ENABLED = 'true';
  assert.equal(
    (await call(`parent-mails/${reserved.id}/history`)).items[0].actor.id,
    lead,
  );
  const [[cancelEvent]] = await db.query(
    "SELECT * FROM document_outbox WHERE aggregate_id=? AND event_type='document.parent_mail.cancelled'",
    [reserved.id],
  );
  parentMailCancelledEventSchema.parse({
    event_id: cancelEvent.event_id,
    type: cancelEvent.event_type,
    version: 1,
    producer: 'document',
    occurred_at: new Date(
      cancelEvent.occurred_at.replace(' ', 'T') + 'Z',
    ).toISOString(),
    payload: cancelEvent.payload,
  });
  const terminalDoc = await makeDocument(),
    terminal = await create(terminalDoc);
  await db.execute(
    "UPDATE document_parent_mail SET status='sent',sent_at=UTC_TIMESTAMP(3),version=2 WHERE id=?",
    [terminal.id],
  );
  assert((await call(`parent-mails/${terminal.id}`)).sent_at);
  await create(terminalDoc, {}, { status: 409 });
  await db.execute(
    "UPDATE document_parent_mail SET status='failed',sent_at=NULL,error_code='DELIVERY_UNKNOWN',version=3 WHERE id=?",
    [terminal.id],
  );
  assert.equal(
    (await call(`parent-mails/${terminal.id}`)).error_code,
    'DELIVERY_UNKNOWN',
  );
  await create(terminalDoc, {}, { status: 409 });
  await db.execute(
    "UPDATE document_parent_mail SET status='blocked',error_code='CONSENT_DENIED',version=4 WHERE id=?",
    [terminal.id],
  );
  assert.equal((await call(`parent-mails/${terminal.id}`)).status, 'blocked');
  await assert.rejects(
    db.execute(
      "UPDATE document_parent_mail SET status='sent',error_code=NULL WHERE id=?",
      [terminal.id],
    ),
  );
  await create(terminalDoc); // explicit retry after a known blocked result is a new request
  console.log(
    'PASS UTC reservations, filtered cursor pagination, create/history/Outbox atomic rollback, processing-vs-cancel lock, deleted-source cancellation, sent/unknown-delivery duplicate prevention, terminal contracts',
  );
  await checkParentMailWorker({
    db,
    call,
    create,
    makeDocument,
    actor,
    learner,
    setOutboxFailure: (v) => {
      outboxFailure = v;
    },
    loseNextBarrier: () => {
      loseBarrierCommit = true;
    },
    failNextSent: () => {
      failSentWrite = true;
    },
  });
} finally {
  outboxFailure = false;
  historyFailure = false;
  await app?.close();
  if (identity) await new Promise((r) => identity.close(r));
  for (const table of tables.reverse()) await db.query(`DROP TABLE ${table}`);
  await db.end();
}
console.log(
  'PASS isolated tables removed; production schema/data unchanged; no AWS SES/SNS or real recipient delivery; SDK transport checked against a local mailbox',
);
