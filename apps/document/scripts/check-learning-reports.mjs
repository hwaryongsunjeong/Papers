// Called by check-learning-dashboard.mjs against isolated real MySQL tables and HTTP controllers.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  documentSchema,
  uploadReportSchema,
  uploadReportBlocks,
  learningReportDataSchema,
  generateLearningReportResponseSchema,
} from '@papers/schemas';
export async function checkReports({ base, db, setOutboxFailure }) {
  const headers = {
    cookie: 'staff',
    origin: 'http://localhost:3000',
    'x-csrf-token': 'x'.repeat(40),
    'content-type': 'application/json',
  };
  const input = { request_id: randomUUID(), kind: 'lms_summary', period: 'd7' };
  async function call(path, method = 'GET', body, status = 200, extra = {}) {
    const response = await fetch(base + path, {
      method,
      headers: { ...headers, ...extra },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json();
    assert.equal(response.status, status, JSON.stringify(data));
    return data;
  }
  const post = (body = input, status = 201, extra = {}) =>
    call('/v2/reports/learning', 'POST', body, status, extra);
  for (const cookie of ['admin', 'lab', 'inactive'])
    await post(input, 403, { cookie });
  await post(input, 401, { cookie: '' });
  await post(input, 503, { cookie: 'unavailable' });
  await post(input, 403, { 'x-csrf-token': '' });
  await post(input, 403, { origin: 'https://evil.invalid' });
  await post({ ...input, kind: 'lms_parent' }, 400);
  await post({ ...input, kind: 'lab_report' }, 400);
  await post({ ...input, score: 100 }, 400);
  await post({ ...input, user_id: 'absent' }, 409);
  await post({ ...input, period: 'term' }, 400);
  await db.execute(
    "UPDATE document_learning_period SET report_ready=FALSE WHERE kind='d7'",
  );
  await post(input, 503);
  await db.execute(
    "UPDATE document_learning_period SET report_ready=TRUE WHERE kind='d7'",
  );
  const [a, b] = await Promise.all([post(), post()]);
  assert.deepEqual(a, b);
  const response = generateLearningReportResponseSchema.parse(a);
  const id = response.document_id;
  const doc = documentSchema.parse(await call('/v2/documents/' + id));
  const report = learningReportDataSchema.parse(doc.report_data);
  assert.equal(doc.status, 'review');
  assert.equal(doc.editable, false);
  assert.deepEqual(doc.actions, []);
  assert.equal(doc.confirmed_by, null);
  assert.equal(doc.confirmed_at, null);
  assert.equal(report.data.totals.logs, 15);
  assert.equal(report.data.learners[0].average_score, 80);
  assert.ok(doc.body.length);
  assert.doesNotMatch(
    JSON.stringify(doc),
    /guardian_email|secret@example|device_os|log_id|consent_granted/,
  );
  await call('/v2/documents/' + id, 'GET', undefined, 404, { cookie: 'admin' });
  await call('/v2/documents/' + id, 'GET', undefined, 404, { cookie: 'lab' });
  await call(
    '/v2/documents/' + id,
    'PATCH',
    { version: 1, title: 'tampered' },
    409,
  );
  await call('/v2/documents/' + id + '/approve', 'POST', { version: 1 }, 403);
  await post({ ...input, user_id: 'u1' }, 409);
  const [events] = await db.execute(
    'SELECT payload FROM document_outbox WHERE aggregate_id=?',
    [id],
  );
  assert.equal(events.length, 1);
  const event =
    typeof events[0].payload === 'string'
      ? JSON.parse(events[0].payload)
      : events[0].payload;
  assert.equal(event.kind, 'lms_summary');
  assert.equal(event.status, 'review');
  const [history] = await db.execute(
    'SELECT * FROM document_status_history WHERE document_id=?',
    [id],
  );
  assert.equal(history.length, 1);
  assert.equal(history[0].new_status, 'review');
  const lead = { cookie: 'lead' };
  const path = '/v2/documents/' + id;
  assert.deepEqual((await call(path, 'GET', undefined, 200, lead)).actions, [
    'approve',
    'reject',
  ]);
  const approved = await call(
    path + '/approve',
    'POST',
    { version: 1 },
    200,
    lead,
  );
  assert.equal(approved.status, 'confirmed');
  assert.equal(approved.version, 2);
  assert.equal((await post()).version, 2);
  await call(
    path + '/reject',
    'POST',
    { version: 2, reason: '변경' },
    409,
    lead,
  );
  await call(path, 'GET', undefined, 200, { cookie: 'admin' });
  const file = {
    title: '업로드',
    filename: '수업.md',
    content_base64: Buffer.from('# 수업\r\n- 복습').toString('base64'),
  };
  const imported = await call('/v2/documents/import', 'POST', file, 201);
  assert.equal(imported.status, 'draft');
  assert.equal(imported.body[0].type, 'heading');
  const [[stored]] = await db.execute(
    'SELECT body_text FROM document WHERE id=?',
    [imported.id],
  );
  assert.equal(stored.body_text, '수업\n복습');
  await call('/v2/documents/import', 'POST', file, 403, { cookie: 'admin' });
  await call(
    '/v2/documents/import',
    'POST',
    { ...file, filename: '내용.pdf' },
    400,
  );
  {
    const previewPath = '/v2/documents/import/preview';
    const countDocs = async () =>
      (await db.execute('SELECT COUNT(*) AS n FROM document'))[0][0].n;
    const priorCount = await countDocs();
    await call(previewPath, 'POST', file, 401, { cookie: '' });
    await call(previewPath, 'POST', file, 403, { cookie: 'admin' });
    await call(previewPath, 'POST', file, 403, { 'x-csrf-token': '' });
    await call(previewPath, 'POST', { ...file, status: 'confirmed' }, 400);
    const preview = uploadReportSchema.parse(
      await call(previewPath, 'POST', file),
    );
    assert.deepEqual(preview.findings, [
      { detail: '수업을 복습합니다.', quote: '# 수업 - 복습' },
      { detail: '복습 항목이 있습니다.', quote: '# 수업 - 복습' },
    ]);
    assert.equal(preview.summary, '수업을 복습합니다. 복습 항목이 있습니다.');
    const noEvidence = await call(
      previewPath,
      'POST',
      { ...file, content_base64: Buffer.from('복습 자료').toString('base64') },
      422,
    );
    assert.equal(noEvidence.code, 'REPORT_NO_EVIDENCE');
    assert.equal(await countDocs(), priorCount);
    const draft = await call(
      '/v2/documents',
      'POST',
      {
        title: '복습 보고',
        body: uploadReportBlocks(file.filename, {
          ...preview,
          summary: '수정한 요약',
        }),
      },
      201,
    );
    assert.equal(draft.status, 'draft');
    assert.equal(draft.kind, 'general');
    assert.equal(draft.editable, true);
    assert.equal(draft.body[2].content, '수정한 요약');
    const draftPath = '/v2/documents/' + draft.id;
    const review = await call(draftPath + '/request-review', 'POST', {
      version: draft.version,
    });
    assert.equal(review.status, 'review');
    await call(
      draftPath,
      'PATCH',
      { version: review.version, title: '잠금 확인' },
      409,
    );
    await call(
      draftPath + '/approve',
      'POST',
      { version: review.version },
      403,
    );
    const rejected = await call(
      draftPath + '/reject',
      'POST',
      { version: review.version, reason: '내용 보완' },
      200,
      lead,
    );
    assert.equal(rejected.editable, true);
    const revised = await call(draftPath, 'PATCH', {
      version: rejected.version,
      body: uploadReportBlocks(file.filename, {
        ...preview,
        summary: '복습 내용 보완',
      }),
    });
    assert.equal(revised.body[2].content, '복습 내용 보완');
    const resubmitted = await call(draftPath + '/request-review', 'POST', {
      version: revised.version,
    });
    const confirmed = await call(
      draftPath + '/approve',
      'POST',
      { version: resubmitted.version },
      200,
      lead,
    );
    assert.equal(confirmed.status, 'confirmed');
    assert.equal(confirmed.editable, false);
  }
  // Do not confirm a report when the count matches but the score list disagrees.
  const pending = {
    ...input,
    request_id: randomUUID(),
    kind: 'lms_parent',
    user_id: 'u1',
  };
  for (const score of [null, 0]) {
    await db.execute(
      "UPDATE document_learning_quiz_rollup SET score=? WHERE period_kind='d7' AND user_id='u1' AND score=60",
      [score],
    );
    try {
      await post(pending, 503);
      const [claims] = await db.execute(
        'SELECT * FROM document_report_request WHERE request_id=?',
        [pending.request_id],
      );
      assert.equal(claims.length, 0);
    } finally {
      await db.execute(
        "UPDATE document_learning_quiz_rollup SET score=60 WHERE period_kind='d7' AND user_id='u1' AND score <=> ?",
        [score],
      );
    }
  }
  await post(pending);
  // A newly delivered quiz must not leak into a previously published aggregate.
  const lateQuiz = randomUUID();
  await db.execute(
    `INSERT INTO document_learning_log(log_id,event_time,user_id,content_id,event_name,progress_status,score,schema_version,batch_id,device_os,content_type,track_id,received_at,source_hash)
    SELECT ?,event_time,user_id,content_id,event_name,progress_status,0,schema_version,batch_id,device_os,content_type,track_id,received_at,source_hash FROM document_learning_log WHERE event_name='quiz_submit' AND user_id='u1' LIMIT 1`,
    [lateQuiz],
  );
  const parent = await post({
    ...input,
    request_id: randomUUID(),
    kind: 'lms_parent',
    user_id: 'u1',
  });
  const parentDoc = await call('/v2/documents/' + parent.document_id);
  const parentPath = '/v2/documents/' + parent.document_id;
  const rejected = await call(
    parentPath + '/reject',
    'POST',
    { version: 1, reason: '집계 확인' },
    200,
    lead,
  );
  assert.equal(rejected.status, 'rejected');
  assert.equal(rejected.editable, false);
  await call(parentPath + '/request-review', 'POST', { version: 2 }, 409, lead);
  await call(parentPath, 'PATCH', { version: 2, title: '변경' }, 409, lead);
  const parentData = learningReportDataSchema.parse(parentDoc.report_data).data;
  assert.deepEqual(
    parentData.quizzes.map((q) => q.score),
    [60, 100],
  );
  assert.equal(parentData.learner.average_score, 80);
  await db.execute('DELETE FROM document_learning_log WHERE log_id=?', [
    lateQuiz,
  ]);
  assert.doesNotMatch(
    JSON.stringify(parentDoc),
    /guardian_email|device_os|log_id|テスト|secret@example/,
  );
  const withoutConsent = await post(
    { ...input, request_id: randomUUID(), kind: 'lms_parent', user_id: 'u2' },
    201,
    { cookie: 'lead' },
  );
  const noScore = (await call('/v2/documents/' + withoutConsent.document_id))
    .report_data.data;
  assert.equal(noScore.learner.average_score, null);
  assert.deepEqual(noScore.quizzes, []);
  const filteredInput = { ...input, request_id: randomUUID(), user_id: 'u1' };
  const filtered = await post(filteredInput);
  assert.equal(
    (await call('/v2/documents/' + filtered.document_id)).report_data.data
      .totals.logs,
    14,
  );
  const failed = { ...input, request_id: randomUUID() };
  const [before] = await db.execute('SELECT COUNT(*) AS n FROM document');
  setOutboxFailure(true);
  try {
    await post(failed, 503);
  } finally {
    setOutboxFailure(false);
  }
  const [after] = await db.execute('SELECT COUNT(*) AS n FROM document');
  assert.equal(after[0].n, before[0].n);
  const [claim] = await db.execute(
    'SELECT * FROM document_report_request WHERE request_id=?',
    [failed.request_id],
  );
  assert.equal(claim.length, 0);
  await post(failed);
  await db.execute(
    'UPDATE document SET deleted_at=UTC_TIMESTAMP(3) WHERE id=?',
    [filtered.document_id],
  );
  await post(filteredInput, 409);
  // Deletion cannot silently recreate a completed request.
  console.log(
    'PASS report HTTP authorization/CSRF, snapshot data, immutable reports and lead review, concurrent idempotency and transactional outbox rollback',
  );
  return id;
}
