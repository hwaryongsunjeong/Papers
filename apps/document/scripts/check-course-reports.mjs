import { checkCourseReportExports } from './check-course-report-exports.mjs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { courseReportDraftSchema, documentSchema } from '@papers/schemas';
import {
  CourseReports,
  cleanupCourseDrafts,
} from '../dist/course-reports/service.js';
import { CourseSentenceGenerator } from '../dist/course-reports/generator.js';
import { CourseReportController } from '../dist/course-reports/controller.js';
import { DocumentsV2 } from '../dist/v2/documents.js';
import { IdentityV2 } from '../dist/v2/identity.js';
import { DocumentErrors } from '../dist/v2/module.js';
const require = createRequire(import.meta.url),
  { NestFactory } = require('@nestjs/core'),
  { Module } = require('@nestjs/common');
export async function checkCourseReports(db, failOutbox) {
  const identity = new IdentityV2(),
    documents = new DocumentsV2(identity);
  await documents.db.end();
  documents.db = db;
  documents.onModuleDestroy = async () => {};
  const generator = new CourseSentenceGenerator();
  let generations = 0;
  const generate = generator.generate.bind(generator);
  generator.generate = async (input) => {
    generations++;
    return generate(input);
  };
  const service = new CourseReports(identity, documents, generator);
  class TestModule {}
  Module({
    controllers: [CourseReportController],
    providers: [{ provide: CourseReports, useValue: service }],
  })(TestModule);
  const app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalFilters(new DocumentErrors());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  process.env.WEB_ORIGIN = 'http://localhost:3000';
  const body = { track_id: 't1', period: 'd7' };
  async function call(path = '', data = body, role = 'staff', headers = {}) {
    const res = await fetch(base + '/v2/course-report-drafts' + path, {
      method: path ? 'POST' : 'PUT',
      headers: {
        cookie: role,
        origin: process.env.WEB_ORIGIN,
        'x-csrf-token': 'x'.repeat(40),
        'content-type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(45000),
    });
    return { status: res.status, data: await res.json() };
  }
  try {
    delete process.env.DOCUMENT_REPORT_GENERATOR_URL;
    for (const role of ['admin', 'lab', 'inactive'])
      assert.equal((await call('', body, role)).status, 403);
    assert.equal(
      (await call('', body, 'staff', { 'x-csrf-token': 'bad' })).status,
      403,
    );
    assert.equal(
      (await call('', body, 'staff', { origin: 'https://invalid.test' }))
        .status,
      403,
    );
    assert.equal((await call('', { ...body, report_data: {} })).status, 400);
    assert.equal(
      (await call('', { ...body, track_id: 'missing' })).status,
      404,
    );
    const opened = await call();
    assert.equal(opened.status, 201);
    const draft = courseReportDraftSchema.parse(opened.data);
    assert.equal(draft.report_data.data.text_source, 'template');
    assert.equal(draft.generator_model, null);
    const repeated = await call();
    assert.equal(repeated.status, 200);
    assert.deepEqual(repeated.data, draft);
    assert.equal(generations, 1);
    assert.equal(
      (await call('/' + draft.draft_id + '/document', {}, 'other')).status,
      404,
    );
    failOutbox(true);
    assert.equal(
      (await call('/' + draft.draft_id + '/document', {})).status,
      503,
    );
    failOutbox(false);
    const [[before]] = await db.query(
      'SELECT document_id FROM document_course_report_receipt WHERE id=?',
      [draft.draft_id],
    );
    assert.equal(before.document_id, null);
    const [[content]] = await db.query(
      'SELECT COUNT(*) AS n FROM document_course_report_draft WHERE id=?',
      [draft.draft_id],
    );
    assert.equal(content.n, 1);
    // Change the current aggregate after preview; confirmation must retain the seen snapshot.
    const [[row]] = await db.query(
      "SELECT payload FROM document_course_analytics WHERE track_id='t1' AND period_kind='d7'",
    );
    const aggregate =
      typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload;
    aggregate.course.title = '집계 후 변경';
    await db.query(
      "UPDATE document_course_analytics SET payload=? WHERE track_id='t1' AND period_kind='d7'",
      [JSON.stringify(aggregate)],
    );
    const confirmations = await Promise.all([
      call('/' + draft.draft_id + '/document', {}),
      call('/' + draft.draft_id + '/document', {}),
    ]);
    assert.deepEqual(confirmations.map((r) => r.status).sort(), [200, 201]);
    const doc = documentSchema.parse(confirmations[0].data);
    assert.deepEqual(doc.report_data, draft.report_data);
    assert.equal(doc.kind, 'lms_course');
    assert.equal(doc.editable, false);
    assert.equal(doc.status, 'confirmed');
    assert.equal(confirmations[1].data.id, doc.id);
    const [[outbox]] = await db.query(
      'SELECT COUNT(*) AS n FROM document_outbox WHERE aggregate_id=?',
      [doc.id],
    );
    assert.equal(outbox.n, 1);
    const [[history]] = await db.query(
      'SELECT COUNT(*) AS n FROM document_status_history WHERE document_id=?',
      [doc.id],
    );
    assert.equal(history.n, 1);
    const [[removed]] = await db.query(
      'SELECT COUNT(*) AS n FROM document_course_report_draft WHERE id=?',
      [draft.draft_id],
    );
    assert.equal(removed.n, 0);
    await db.query(
      'UPDATE document_course_report_receipt SET expires_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE id=?',
      [draft.draft_id],
    );
    assert.equal(
      (await call('/' + draft.draft_id + '/document', {})).status,
      200,
    );
    const expired = (await call()).data;
    await db.query(
      'UPDATE document_course_report_receipt SET expires_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE id=?',
      [expired.draft_id],
    );
    assert.equal(
      (await call('/' + expired.draft_id + '/document', {})).status,
      410,
    );
    assert.equal(await cleanupCourseDrafts(db), 1);
    assert.equal(
      (await call('/' + expired.draft_id + '/document', {})).status,
      410,
    );
    assert.equal(
      (await call('/' + expired.draft_id + '/document', {}, 'other')).status,
      404,
    );
    const fresh = (await call()).data;
    assert.notEqual(fresh.draft_id, expired.draft_id);
    aggregate.generation = randomUUID();
    aggregate.refreshed_at = new Date().toISOString();
    await db.query(
      "UPDATE document_course_analytics SET payload=? WHERE track_id='t1' AND period_kind='d7'",
      [JSON.stringify(aggregate)],
    );
    await db.query(
      "UPDATE document_course_analytics_period SET generation=? WHERE kind='d7'",
      [aggregate.generation],
    );
    const newer = (await call()).data;
    assert.notEqual(newer.draft_id, fresh.draft_id);
    await checkCourseReportExports(db, documents, identity, doc);
    await db.query(
      'UPDATE document SET deleted_at=UTC_TIMESTAMP(3) WHERE id=?',
      [doc.id],
    );
    assert.equal(
      (await call('/' + draft.draft_id + '/document', {})).status,
      409,
    );
    console.log(
      'PASS course report HTTP role/CSRF/origin, template preview reuse, owner isolation, atomic Outbox rollback, concurrent confirmation once, immutable snapshot, expiry cleanup/receipts, generation replacement and deleted report replay',
    );
  } finally {
    failOutbox(false);
    await app.close();
  }
}
