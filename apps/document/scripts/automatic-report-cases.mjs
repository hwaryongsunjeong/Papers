// Run only with the prefixed fixture pools from the dashboard and course suites.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { automaticReportStatusSchema } from '@papers/schemas';
import { processAutomaticReport } from '../dist/reports/worker.js';
import { CourseSentenceGenerator } from '../dist/course-reports/generator.js';

export async function automaticReportCases(base, db, selection, failOutbox) {
  const input = { ...selection, period: 'd7', request_id: randomUUID() };
  const path = base + '/v2/reports/jobs';
  const headers = {
    cookie: 'staff',
    origin: 'http://localhost:3000',
    'x-csrf-token': 'x'.repeat(40),
    'content-type': 'application/json',
  };
  const submit = (body = input, cookie = 'staff') =>
    fetch(path, {
      method: 'POST',
      headers: { ...headers, cookie },
      body: JSON.stringify(body),
    });
  const read = async () => {
    const response = await fetch(path + '/' + input.request_id, { headers });
    assert.equal(response.status, 200);
    return automaticReportStatusSchema.parse(await response.json());
  };
  let active = true;
  const identity = {
    people: async ([id]) => [
      {
        id,
        name: '검증',
        role: 'STAFF',
        department_key: 'service',
        is_active: active,
      },
    ],
  };
  const work = () =>
    processAutomaticReport(
      db,
      input.kind === 'lms_course',
      identity,
      new CourseSentenceGenerator(),
    );
  assert.equal((await submit(input, 'lab')).status, 403);
  assert.equal(
    (await submit({ ...input, document_id: randomUUID() })).status,
    400,
  );
  const requests = await Promise.all([submit(), submit()]);
  for (const response of requests) {
    assert.equal(response.status, 202);
    assert.equal((await response.json()).status, 'queued');
  }
  assert.equal((await submit({ ...input, period: 'd30' })).status, 409);
  // No status read or confirmation by the client until after the worker finishes.
  failOutbox(true);
  try {
    await assert.rejects(work(), /Injected/);
  } finally {
    failOutbox(false);
  }
  const [[row]] = await db.execute(
    'SELECT id,state FROM document_automatic_report WHERE request_id=?',
    [input.request_id],
  );
  assert.equal(row.state, 'running');
  const [partial] = await db.execute('SELECT id FROM document WHERE id=?', [
    row.id,
  ]);
  assert.equal(partial.length, 0);
  await db.execute(
    'UPDATE document_automatic_report SET available_at=UTC_TIMESTAMP(3) WHERE id=?',
    [row.id],
  );
  const outcomes = await Promise.all([work(), work()]);
  assert.equal(outcomes.filter((x) => x === 'confirmed').length, 1);
  const foreign = await fetch(path + '/' + input.request_id, {
    headers: { ...headers, cookie: 'other' },
  });
  assert.equal(foreign.status, 404);
  const done = await read();
  assert.deepEqual(done, {
    request_id: input.request_id,
    kind: input.kind,
    status: 'confirmed',
    document_id: row.id,
  });
  assert.deepEqual(await (await submit()).json(), done);
  const [[saved]] = await db.execute(
    `SELECT j.snapshot,j.attempts,d.status,d.kind,
      (SELECT COUNT(*) FROM document_outbox WHERE aggregate_id=d.id) events,
      (SELECT COUNT(*) FROM document_status_history WHERE document_id=d.id) histories
      FROM document_automatic_report j JOIN document d ON j.document_id=d.id WHERE j.id=?`,
    [row.id],
  );
  assert.deepEqual(
    { ...saved },
    {
      snapshot: null,
      attempts: 2,
      status: 'confirmed',
      kind: input.kind,
      events: 1,
      histories: 1,
    },
  );
  active = false;
  input.request_id = randomUUID();
  assert.equal((await submit()).status, 202);
  assert.equal(await work(), 'failed');
  assert.equal((await read()).error_code, 'FORBIDDEN');
  console.log(
    'PASS automatic report',
    input.kind,
    'retry, rollback, ownership, idempotency and server confirmation',
  );
}
