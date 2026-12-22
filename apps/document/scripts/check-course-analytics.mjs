import { checkCourseReports } from './check-course-reports.mjs';
// Explicit opt-in. All writes target random-prefix tables; no application data is changed.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { database } from '@papers/server';
import {
  courseAnalyticsSchema,
  courseAnalyticsListSchema,
} from '@papers/schemas';
import { CourseAggregator } from '../dist/course-analytics/aggregate.js';
import {
  CourseQueries,
  CourseAnalyticsController,
} from '../dist/course-analytics/query.js';
import { courseFixture } from '../dist/course-analytics/fixture.js';
import { LearningReceiver } from '../dist/learning/receiver.js';
import { IdentityV2 } from '../dist/v2/identity.js';
import { DocumentErrors } from '../dist/v2/module.js';
const require = createRequire(import.meta.url),
  { NestFactory } = require('@nestjs/core'),
  { Module } = require('@nestjs/common');
assert.equal(process.env.COURSE_ANALYTICS_TEST_DB, '1');
const prefix = 'test_' + randomUUID().replaceAll('-', '').slice(0, 10) + '_';
const source = database('document'),
  created = [];
const tableNames = new Set();
let reportFailure = false;
let injectFailure = false,
  app,
  identity;
const rewrite = (sql) =>
  sql
    .replace(
      /\b(?:document(?:_[a-z_]+)?|course_improvement|library_item|library_recent_use|comment|notification)\b/g,
      (n) => (tableNames.has(n) ? prefix + n : n),
    )
    .replaceAll(':course-analytics', ':' + prefix + 'course');
const wrap = (target) =>
  new Proxy(target, {
    get(obj, key) {
      if (key === 'execute' || key === 'query')
        return (sql, args) => {
          if (
            injectFailure &&
            sql.startsWith('INSERT INTO document_course_analytics(')
          )
            throw Error('Injected publication failure');
          if (reportFailure && sql.startsWith('INSERT INTO document_outbox'))
            throw Error('Injected report Outbox failure');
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
  worker = new CourseAggregator(db, { pageSize: 2 });
const now = new Date('2026-12-16T00:00:00.000Z');
const event = (type, payload) =>
  JSON.stringify({
    event_id: randomUUID(),
    type,
    version: 1,
    producer: 'lms_api',
    occurred_at: now.toISOString(),
    payload,
  });
try {
  for (const file of [
    '001_documents.sql',
    '002_document_workflow.sql',
    '006_learning_inbox.sql',
    '007_lms_reference.sql',
    '023_lms_reference_lifecycle.sql',
    '008_lms_reviews.sql',
    '010_learning_dashboard.sql',
    '019_document_course_analytics.sql',
    '014_course_improvements.sql',
    '020_course_report_drafts.sql',
    '024_course_report_queue.sql',
    '025_automatic_reports.sql',
    '015_document_exports.sql',
    '016_document_export_worker.sql',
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
      if (name) tableNames.add(name);
      await db.query(stmt);
      if (name) created.push(name);
    }
  }
  assert.equal(
    rewrite('SELECT document_id FROM document'),
    'SELECT document_id FROM ' + prefix + 'document',
  );
  const fixture = courseFixture();
  for (const r of fixture.references) {
    const id =
      r.kind === 'learner'
        ? r.user_id
        : r.kind === 'track'
          ? r.track_id
          : r.kind === 'section'
            ? r.section_id
            : r.kind === 'content'
              ? r.content_id
              : r.question_id;
    await receiver.accept(
      event('lms.reference.updated', { entity_id: id, revision: 1, data: r }),
    );
  }
  // Details can precede logs; duplicate log deliveries are ignored by the receiver.
  for (const d of fixture.details)
    await receiver.accept(event('lms.learning_detail.recorded', d));
  for (const l of fixture.logs) {
    await receiver.accept(event('lms.learning_log.recorded', l));
    await receiver.accept(event('lms.learning_log.recorded', l));
  }
  for (const r of fixture.reviews)
    await receiver.accept(event('lms.review.changed', r));
  identity = createServer((req, res) => {
    if (req.url.startsWith('/internal/v2/users?')) {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ items: [] }));
      return;
    }
    const role = req.headers.cookie;
    res.setHeader('content-type', 'application/json');
    if (!role || role === 'outage') {
      res.writeHead(role ? 503 : 401);
      res.end('{}');
      return;
    }
    res.end(
      JSON.stringify({
        user: {
          id:
            role === 'other'
              ? '22222222-2222-4222-8222-222222222222'
              : '11111111-1111-4111-8111-111111111111',
          login_id: 'test@example.invalid',
          name: '검증',
          role: role === 'admin' ? 'ADMIN' : role === 'lead' ? 'LEAD' : 'STAFF',
          department_key:
            role === 'admin' ? null : role === 'lab' ? 'lab' : 'service',
          is_active: role !== 'inactive',
          must_change_password: false,
          created_at: '2026-01-01T00:00:00Z',
          version: 1,
        },
        csrf_token: 'x'.repeat(40),
      }),
    );
  });
  await new Promise((r) => identity.listen(0, '127.0.0.1', r));
  process.env.IDENTITY_URL = 'http://127.0.0.1:' + identity.address().port;
  process.env.IDENTITY_INTERNAL_URL = process.env.IDENTITY_URL;
  const queries = new CourseQueries(new IdentityV2());
  await queries.db.end();
  queries.db = db;
  class TestModule {}
  Module({
    controllers: [CourseAnalyticsController],
    providers: [{ provide: CourseQueries, useValue: queries }],
  })(TestModule);
  app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalFilters(new DocumentErrors());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  async function get(path = '', role = 'staff', status = 200) {
    const response = await fetch(base + '/v2/dashboards/courses' + path, {
      headers: role ? { cookie: role } : {},
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(response.status, status, `${path} ${role}`);
    return response.json();
  }
  await get('?period=d7', 'staff', 503);
  for (const r of ['lab', 'admin', 'inactive']) await get('', r, 403);
  await get('', '', 401);
  await get('', 'outage', 503);
  await get('?period=all', 'staff', 400);
  await get('?extra=true', 'staff', 400);
  assert.equal(await worker.run(now), 'refreshed');
  const c = courseAnalyticsSchema.parse(await get('/t1?period=d7'));
  assert.equal(c.course.cohort_learners, 2);
  assert.equal(c.course.completed_learners, 1);
  assert.equal(c.course.average_quiz_score, 50);
  assert.equal(c.videos[0].buckets[1].unfinished_learners, 2);
  assert.equal(c.questions[0].correct_rate, 50);
  assert.equal(c.coverage.missing_details, 1);
  assert.equal(c.reviews.aspects[0].positive_reviews, 1);
  assert(!JSON.stringify(c).includes('guardian_email'));
  const list = courseAnalyticsListSchema.parse(await get('?period=d7', 'lead'));
  assert.equal(list.items.length, 2);
  await db.query(
    "UPDATE document_course_analytics_period SET refreshed_at=UTC_TIMESTAMP(3)-INTERVAL 31 MINUTE WHERE kind='d7'",
  );
  assert.equal((await get('/t1?period=d7')).stale, true);
  assert.equal((await get('?period=d7')).stale, true);
  await db.query(
    "UPDATE document_course_analytics_period SET refreshed_at=UTC_TIMESTAMP(3) WHERE kind='d7'",
  );
  assert.equal((await get('/t1?period=d7')).stale, false);
  assert.equal((await get('?period=d7')).stale, false);
  await assert.rejects(
    new CourseAggregator(db, {
      pageSize: 2,
      sourceLimit: fixture.references.length,
    }).run(now),
    /COURSE_SOURCE_LIMIT:logs/,
  );
  let samples = 0;
  await assert.rejects(
    new CourseAggregator(db, {
      limitMB: 100,
      rss: () => (++samples > 2 ? 90 * 1024 * 1024 : 0),
    }).run(now),
    /COURSE_MEMORY_GUARD/,
  );
  assert.equal((await get('/t1?period=d7')).generation, c.generation);
  assert.equal(list.generation, c.generation);
  await get('/unknown', 'staff', 404);
  await get('?period=term', 'staff', 400);
  injectFailure = true;
  await assert.rejects(worker.run(now));
  injectFailure = false;
  assert.equal((await get('/t1?period=d7')).generation, c.generation);
  const lock = await db.getConnection();
  try {
    await lock.query(
      "SELECT GET_LOCK(CONCAT(DATABASE(),':course-analytics'),0)",
    );
    assert.equal(await worker.run(now), 'busy');
  } finally {
    await lock.query(
      "SELECT RELEASE_LOCK(CONCAT(DATABASE(),':course-analytics'))",
    );
    lock.release();
  }
  const missing = fixture.logs.find((l) => l.event_name === 'video_complete');
  await receiver.accept(
    event('lms.learning_detail.recorded', {
      log_id: missing.log_id,
      playback: {
        position_sec: 108,
        prev_position_sec: null,
        playback_rate: 1,
      },
      answers: null,
    }),
  );
  await worker.run(now, '2026-12-09', '2026-12-31');
  const refreshed = await get('/t1?period=d7');
  assert.notEqual(refreshed.generation, c.generation);
  assert.equal(refreshed.coverage.missing_details, 0);
  assert.equal((await get('/t1?period=term')).course.cohort_learners, 2);
  await assert.rejects(worker.run(new Date('2026-12-15T00:00:00Z')));
  assert.equal((await get('/t1?period=d7')).generation, refreshed.generation);
  const send = (payload) =>
    receiver.accept(event('lms.reference.updated', payload));
  const snapshot = (id, revision) => ({
    entity_id: id,
    revision,
    data: fixture.references.find(
      (r) => r.kind === 'track' && r.track_id === id,
    ),
  });
  const removed = (id, revision) => ({
    entity_id: id,
    revision,
    kind: 'track',
    removed_at: now.toISOString(),
  });
  const late = event('lms.reference.updated', removed('late', 2));
  await assert.rejects(receiver.accept(late), /REFERENCE_NOT_YET_RECEIVED/);
  await send({
    entity_id: 'late',
    revision: 1,
    data: { ...snapshot('t1', 1).data, track_id: 'late' },
  });
  assert.equal(await receiver.accept(late), 'stored');
  assert.equal(await receiver.accept(late), 'duplicate');
  await send(removed('t2', 2));
  await send(removed('t2', 2));
  await send(snapshot('t2', 1));
  await assert.rejects(send(snapshot('t2', 2)), /REFERENCE_CONTENT_CONFLICT/);
  const retired = snapshot('t1', 2);
  await send({
    ...retired,
    data: { ...retired.data, retired_at: now.toISOString() },
  });
  await worker.run(now);
  assert.deepEqual(
    (await get('?period=d7')).items.map((t) => t.lifecycle),
    ['retired'],
  );
  await send(removed('t1', 3));
  await worker.run(now);
  const historical = await get('/t1?period=d7');
  assert.equal(historical.course.lifecycle, 'removed');
  assert.equal(historical.course.title, c.course.title);
  assert.deepEqual(historical.videos, refreshed.videos);
  await send(snapshot('t1', 4));
  await send(snapshot('t2', 3));
  await worker.run(now);
  assert.deepEqual(
    (await get('?period=d7')).items.map((t) => t.lifecycle),
    ['active', 'active'],
  );
  console.log(
    'PASS lifecycle ordering, retry, conflict, history and restoration',
  );
  await checkCourseReports(db, (value) => {
    reportFailure = value;
  });
  console.log(
    'PASS real MySQL migration, inbox duplicate/detail-first delivery, metrics, Nest HTTP/Zod, auth roles/outage, empty/not-ready/term, atomic rollback, advisory lock, late detail refresh and newer snapshot protection',
  );
} finally {
  // app lifecycle owns a pool; drop isolated tables before closing it.
  try {
    for (const table of created.reverse())
      await db.query('DROP TABLE ' + table);
    console.log('PASS isolated tables removed; application data unchanged');
  } finally {
    if (app) await app.close();
    else await source.end();
    if (identity) await new Promise((r) => identity.close(r));
  }
}
