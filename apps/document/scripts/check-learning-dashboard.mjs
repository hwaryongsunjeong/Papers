import { AutomaticReportsController } from '../dist/reports/automatic.js';
import { CourseReports } from '../dist/course-reports/service.js';
import { automaticReportCases } from './automatic-report-cases.mjs';
// Isolated tables in the configured Document database; no application tables are mutated.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { database } from '@papers/server';
import {
  learningDashboardResponseSchema,
  learningLogsResponseSchema,
} from '@papers/schemas';
import { LearningReports } from '../dist/reports/service.js';
import { DocumentsV2 } from '../dist/v2/documents.js';
import { DocumentFeedsV2 } from '../dist/v2/feeds.js';
import { DocumentCommentsV2 } from '../dist/v2/comments.js';
import { checkReports } from './check-learning-reports.mjs';
import { LearningAggregator } from '../dist/dashboard/aggregate.js';
import { LearningQueries } from '../dist/dashboard/query.js';
import { LearningReceiver } from '../dist/learning/receiver.js';
import { IdentityV2 } from '../dist/v2/identity.js';
import {
  LearningDashboardController,
  LearningReportsController,
  DocumentsController,
  DocumentErrors,
} from '../dist/v2/module.js';
const require = createRequire(import.meta.url);
const { NestFactory } = require('@nestjs/core');
const { Module } = require('@nestjs/common');
const prefix = 'test_' + randomUUID().replaceAll('-', '').slice(0, 10) + '_';
const source = database('document'),
  created = [];
const rewrite = (sql) =>
  sql
    .replace(
      /\b(?:document(?:_(?:learning_[a-z_]+|lms_reference|inbox|outbox|status_history|report_request|automatic_report|cc|star))?|library_item|library_recent_use|comment|notification)\b/g,
      (name) => prefix + name,
    )
    .replaceAll(':learning-rollup', ':' + prefix + 'learning-rollup');
let failOutbox = false;
const wrap = (target) =>
  new Proxy(target, {
    get(obj, key) {
      if (key === 'execute' || key === 'query')
        return (sql, args) => {
          if (failOutbox && sql.startsWith('INSERT INTO document_outbox'))
            throw new Error('Injected outbox failure');
          return obj[key](rewrite(sql), args);
        };
      if (key === 'getConnection')
        return async () => wrap(await obj.getConnection());
      const value = obj[key];
      return typeof value === 'function' ? value.bind(obj) : value;
    },
  });
const db = wrap(source),
  receiver = new LearningReceiver(db),
  aggregate = new LearningAggregator(db);
const now = new Date('2026-12-16T00:00:00Z'),
  from = '2026-12-08T15:00:00.000Z',
  to = '2026-12-15T15:00:00.000Z';
const stamp = (seconds) =>
  new Date(Date.parse(from) + seconds * 1000).toISOString();
const actorId = randomUUID();
process.env.WEB_ORIGIN = 'http://localhost:3000';
let app, identity, queries, documents, uploadModel;
async function ref(data, revision = 1) {
  const id = data.user_id ?? data.content_id ?? data.track_id;
  await receiver.accept(
    JSON.stringify({
      event_id: randomUUID(),
      type: 'lms.reference.updated',
      version: 1,
      occurred_at: stamp(0),
      producer: 'lms_api',
      payload: { entity_id: id, revision, data },
    }),
  );
}
async function log(
  user,
  track,
  content,
  event,
  time,
  score = null,
  progress = 0,
) {
  const id = randomUUID();
  const envelope = {
    event_id: randomUUID(),
    type: 'lms.learning_log.recorded',
    version: 1,
    occurred_at: time,
    producer: 'lms_api',
    payload: {
      log_id: id,
      event_time: time,
      user_id: user,
      content_id: content,
      event_name: event,
      progress_status: progress,
      score,
      schema_version: '1.0',
      batch_id: null,
      device_os: 'Windows',
      content_type:
        event === 'course_start'
          ? 'track'
          : event.startsWith('quiz_')
            ? 'quiz'
            : 'video',
      track_id: track,
      received_at: time,
    },
  };
  const body = JSON.stringify(envelope);
  assert.equal(await receiver.accept(body), 'stored');
  assert.equal(await receiver.accept(body), 'duplicate');
  return id;
}
const counts = async () => {
  const [r] = await db.execute(
    'SELECT SUM(events) AS n FROM document_learning_user_rollup WHERE period_kind=?',
    ['d7'],
  );
  return Number(r[0].n ?? 0);
};
try {
  for (const file of [
    '001_documents.sql',
    '002_document_workflow.sql',
    '006_learning_inbox.sql',
    '007_lms_reference.sql',
    '023_lms_reference_lifecycle.sql',
    '010_learning_dashboard.sql',
    '011_learning_reports.sql',
    '025_automatic_reports.sql',
  ]) {
    const statements = (
      await readFile(
        new URL('../migrations-v2/' + file, import.meta.url),
        'utf8',
      )
    )
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const statement of statements) {
      await db.query(statement);
      const name = statement.match(/CREATE TABLE ([a-z_]+)/)?.[1];
      if (name) created.push(name);
    }
  }
  identity = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.startsWith('/internal/v2/users?')) {
      res.end(JSON.stringify({ items: [] }));
      return;
    }
    const role = req.headers.cookie;
    if (!role) {
      res.writeHead(401);
      res.end('{}');
      return;
    }
    if (role === 'unavailable') {
      res.writeHead(503);
      res.end('{}');
      return;
    }
    const isAdmin = role === 'admin';
    res.end(
      JSON.stringify({
        user: {
          id: role === 'other' ? randomUUID() : actorId,
          login_id: 'dashboard-check@example.invalid',
          name: '검증',
          is_active: role !== 'inactive',
          must_change_password: false,
          created_at: '2026-01-01T00:00:00Z',
          version: 1,
          role: isAdmin ? 'ADMIN' : role === 'lead' ? 'LEAD' : 'STAFF',
          department_key: isAdmin ? null : role === 'lab' ? 'lab' : 'service',
        },
        csrf_token: 'x'.repeat(40),
      }),
    );
  });
  await new Promise((resolve) => identity.listen(0, '127.0.0.1', resolve));
  process.env.IDENTITY_URL = 'http://127.0.0.1:' + identity.address().port;
  process.env.IDENTITY_INTERNAL_URL = process.env.IDENTITY_URL;
  // Bind the model locally even when the parent shell has production credentials.
  uploadModel = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    if (
      req.url !== '/v1/chat/completions' ||
      req.headers.authorization !== 'Bearer local-test' ||
      req.headers.cookie ||
      !body.includes('복습')
    ) {
      res.writeHead(400).end();
      return;
    }
    const content = JSON.stringify({
      summary: '근거 없는 일정은 월요일입니다.',
      findings: [
        { detail: '수업을 복습합니다.', quote: '# 수업 - 복습' },
        { detail: '복습 항목이 있습니다.', quote: '# 수업 - 복습' },
        { detail: '수업을  복습합니다', quote: '수업' },
        { detail: '월요일', quote: '월요일' },
      ],
    });
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
  await new Promise((resolve) => uploadModel.listen(0, '127.0.0.1', resolve));
  process.env.DOCUMENT_REPORT_GENERATOR_URL =
    'http://127.0.0.1:' + uploadModel.address().port + '/v1/chat/completions';
  process.env.DOCUMENT_REPORT_GENERATOR_TOKEN = 'local-test';
  queries = new LearningQueries(new IdentityV2());
  await queries.db.end();
  queries.db = db;
  documents = new DocumentsV2(new IdentityV2());
  await documents.db.end();
  documents.db = db;
  const reports = new LearningReports(new IdentityV2(), documents, queries);
  class TestModule {}
  Module({
    controllers: [
      AutomaticReportsController,
      LearningDashboardController,
      LearningReportsController,
      DocumentsController,
    ],
    providers: [
      { provide: IdentityV2, useValue: new IdentityV2() },
      { provide: CourseReports, useValue: {} },
      { provide: LearningQueries, useValue: queries },
      { provide: LearningReports, useValue: reports },
      { provide: DocumentsV2, useValue: documents },
      { provide: DocumentFeedsV2, useValue: {} },
      { provide: DocumentCommentsV2, useValue: {} },
    ],
  })(TestModule);
  app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalFilters(new DocumentErrors());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  async function get(path, role = 'staff', status = 200) {
    const r = await fetch(base + '/v2/dashboards/learning' + path, {
      headers: role ? { cookie: role } : {},
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(r.status, status, `HTTP ${path} role=${role}`);
    return r.json();
  }
  assert.equal(
    (await get('?period=d7', 'staff', 503)).code,
    'LEARNING_AGGREGATE_NOT_READY',
  );
  for (const role of ['admin', 'lab', 'inactive']) await get('', role, 403);
  await get('', null, 401);
  await get('', 'unavailable', 503);
  await get('?period=bad', 'staff', 400);
  await get('/logs?from=2026-12-01&to=bad', 'staff', 400);
  console.log(
    'PASS actual HTTP authorization, upstream failure and input validation',
  );
  await ref({
    kind: 'learner',
    user_id: 'u1',
    name: '테스트 하나',
    guardian_email: 'secret@example.invalid',
    consent: { granted: true, version: 1, updated_at: stamp(0) },
  });
  await ref({
    kind: 'learner',
    user_id: 'u2',
    name: '테스트 둘',
    guardian_email: 'secret2@example.invalid',
    consent: { granted: false, version: 1, updated_at: stamp(0) },
  });
  for (const track of ['t1', 't2'])
    await ref({
      kind: 'track',
      track_id: track,
      title: track,
      category_id: 'cat',
      category_name: '테스트',
      difficulty: 'basic',
    });
  for (let i = 1; i <= 10; i++)
    await ref({
      kind: 'content',
      content_id: 'c' + i,
      track_id: 't1',
      section_id: null,
      content_type: i === 10 ? 'quiz' : 'video',
      title: 'c' + i,
      difficulty: 'basic',
      position: i,
      duration_sec: i === 10 ? null : 100,
    });
  await ref({
    kind: 'content',
    content_id: 'old',
    track_id: 't2',
    section_id: null,
    content_type: 'video',
    title: 'old',
    difficulty: 'basic',
    position: 1,
    duration_sec: 100,
  });
  await log('u1', 't1', 't1', 'course_start', from);
  await log('u2', 't2', 't2', 'course_start', stamp(-86400));
  await log('u1', 't1', 'c1', 'video_start', stamp(1));
  await log('u1', 't1', 'c1', 'video_start', stamp(2));
  await log('u1', 't1', 'c2', 'video_start', stamp(3));
  for (let i = 1; i <= 8; i++)
    await log('u1', 't1', 'c' + i, 'video_complete', stamp(10 + i), null, 90);
  await log('u1', 't1', 'c10', 'quiz_submit', stamp(30), 60, 100);
  await log('u1', 't1', 'c10', 'quiz_submit', stamp(31), 100, 100);
  await log('u2', 't2', 'old', 'video_start', stamp(32));
  await log('u2', 't2', 'old', 'video_complete', to, null, 100); // upper boundary excluded
  assert.equal(await aggregate.run(now), 'refreshed');
  assert.equal(await counts(), 15);
  const dash = learningDashboardResponseSchema.parse(await get('?period=d7'));
  assert.deepEqual(dash.period, { kind: 'd7', from, to });
  assert.deepEqual(dash.totals, {
    logs: 15,
    learners: 2,
    video_views: 3,
    quiz_attempts: 2,
  });
  assert.equal(dash.learners[0].average_score, 80);
  assert.equal(dash.learners[0].progress[0].progress, 90);
  assert.equal(dash.learners[0].progress[0].completed, true);
  assert.equal(dash.tracks.length, 1); // u2 enrolled before the period, not its cohort
  assert.equal(dash.tracks[0].learners, 1);
  assert.equal(dash.tracks[0].completed, 1);
  assert.equal(JSON.stringify(dash).includes('guardian_email'), false);
  assert.equal(JSON.stringify(dash).includes('secret@example'), false);
  await db.query(
    "UPDATE document_lms_reference SET removed_at=UTC_TIMESTAMP(3) WHERE entity_kind='content'",
  );
  await db.query(
    "UPDATE document_lms_reference SET payload=JSON_SET(payload,'$.retired_at','2026-12-18T00:00:00.000Z') WHERE entity_kind='track'",
  );
  await aggregate.run(now);
  assert.deepEqual((await get('?period=d7')).totals, dash.totals);
  assert.equal((await get('?period=d7&user_id=u1', 'lead')).totals.logs, 14);
  assert.equal((await get('?period=d7&user_id=absent')).totals.logs, 0);
  await get('?period=term', 'staff', 400);
  assert.equal(await aggregate.run(now, undefined, undefined, true), 'current');
  console.log(
    'PASS duplicates, KST bounds, distinct video views, retakes, progress and enrollment cohort',
  );
  for (const selection of [
    { kind: 'lms_summary' },
    { kind: 'lms_parent', user_id: 'u1' },
  ])
    await automaticReportCases(base, db, selection, (value) => {
      failOutbox = value;
    });
  const savedReport = await checkReports({
    base,
    db,
    setOutboxFailure: (value) => {
      failOutbox = value;
    },
  });
  const args = new URLSearchParams({ from, to, user_id: 'u1', limit: '3' });
  let cursor = null;
  const seen = [];
  do {
    const params = new URLSearchParams(args);
    if (cursor) params.set('cursor', cursor);
    const page = learningLogsResponseSchema.parse(await get('/logs?' + params));
    seen.push(...page.items.map((l) => l.log_id));
    cursor = page.next_cursor;
  } while (cursor);
  assert.equal(seen.length, 14);
  assert.equal(new Set(seen).size, 14);
  const first = await get('/logs?' + args);
  await get(
    '/logs?' +
      new URLSearchParams({
        ...Object.fromEntries(args),
        user_id: 'u2',
        cursor: first.next_cursor,
      }),
    'staff',
    400,
  );
  assert.equal(
    (
      await get(
        '/logs?' +
          new URLSearchParams({
            from,
            to,
            event_name: 'quiz_submit',
            track_id: 't1',
          }),
      )
    ).items.length,
    2,
  );
  await get('/logs?' + args, 'admin', 403);
  console.log(
    'PASS keyset pagination, filters and cross-filter cursor rejection',
  );
  // Deliver an earlier event after publishing the first aggregate. Next rebuild recomputes it.
  await log('u1', 't1', 'c1', 'video_pause', stamp(5), null, 25);
  assert.equal((await get('?period=d7')).totals.logs, 15);
  await aggregate.run(now);
  assert.equal((await get('?period=d7')).totals.logs, 16);
  await aggregate.run(now, '2026-12-09', '2026-12-15');
  assert.equal((await get('?period=term')).totals.logs, 16);
  console.log('PASS late event recomputation and explicitly configured term');
  // Grow curriculum after observing completion: progress falls, completion remains true.
  await ref({
    kind: 'content',
    content_id: 'c11',
    track_id: 't1',
    section_id: null,
    content_type: 'video',
    title: 'new',
    difficulty: 'basic',
    position: 11,
    duration_sec: 100,
  });
  await aggregate.run(now);
  const grown = await get('?period=d7&user_id=u1');
  assert.equal(grown.learners[0].progress[0].progress, 81);
  assert.equal(grown.learners[0].progress[0].completed, true);
  const lock = await db.getConnection();
  await lock.query("SELECT GET_LOCK(CONCAT(DATABASE(), ':learning-rollup'),0)");
  assert.equal(await aggregate.run(now), 'busy');
  await lock.query(
    "SELECT RELEASE_LOCK(CONCAT(DATABASE(), ':learning-rollup'))",
  );
  lock.release();
  const invalid = await log('unknown', 't1', 't1', 'course_start', stamp(40));
  await assert.rejects(aggregate.run(now), /LEARNING_REFERENCE_INCOMPLETE/);
  assert.equal((await get('?period=d7')).totals.logs, 16);
  await db.execute('DELETE FROM document_learning_log WHERE log_id=?', [
    invalid,
  ]);
  console.log(
    'PASS sticky completion, exclusive aggregation and previous snapshot retention on failure',
  );
  await aggregate.run(new Date('2027-12-16T00:00:00Z'));
  const empty = await get('?period=d7');
  assert.deepEqual(empty.totals, {
    logs: 0,
    learners: 0,
    video_views: 0,
    quiz_attempts: 0,
  });
  assert.equal(empty.last_event_at, null);
  assert.deepEqual(empty.learners, []);
  assert.deepEqual(empty.tracks, []);
  console.log('PASS real empty snapshot');
  const saved = await fetch(base + '/v2/documents/' + savedReport, {
    headers: { cookie: 'staff' },
  }).then((r) => r.json());
  assert.equal(saved.report_data.data.totals.logs, 15);
  const emptyReport = await fetch(base + '/v2/reports/learning', {
    method: 'POST',
    headers: {
      cookie: 'staff',
      origin: 'http://localhost:3000',
      'x-csrf-token': 'x'.repeat(40),
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      request_id: randomUUID(),
      kind: 'lms_summary',
      period: 'd7',
    }),
  });
  assert.equal(emptyReport.status, 409);
  console.log(
    'PASS immutable report after aggregate rebuild and empty generation rejection',
  );
} finally {
  if (app) {
    queries.db = { end: async () => {} };
    documents.db = { end: async () => {} };
    await app.close();
  }
  if (uploadModel) await new Promise((resolve) => uploadModel.close(resolve));
  if (identity) await new Promise((resolve) => identity.close(resolve));
  for (const table of created.reverse())
    await db.query('DROP TABLE IF EXISTS ' + table);
  await source.end();
  console.log('Isolated test tables removed:', prefix);
}
