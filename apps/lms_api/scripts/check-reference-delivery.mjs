import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
const run = promisify(execFile);
export async function checkReferenceDelivery({
  db,
  env,
  base,
  receiver,
  child,
  stop,
  wait,
}) {
  const cwd = fileURLToPath(new URL('..', import.meta.url));
  const sync = () =>
    run(process.execPath, ['dist/sync-reference-main.js'], {
      cwd,
      env: { ...env, LMS_DB_USER: 'lms_reader' },
      timeout: 30000,
    });
  await db.query(
    "INSERT INTO section VALUES('lifecycle','integer-m1','Lifecycle',9999)",
  );
  await sync();
  const [first] = await db.query(
    "SELECT COUNT(*) AS n FROM lms_outbox WHERE event_type='lms.reference.updated'",
  );
  assert.ok(first[0].n > 100);
  await sync();
  const [second] = await db.query(
    "SELECT COUNT(*) AS n FROM lms_outbox WHERE event_type='lms.reference.updated'",
  );
  assert.equal(first[0].n, second[0].n);
  const change = async (granted) => {
    const learner = await (await fetch(base + '/v1/learners/learner05')).json();
    const r = await fetch(base + '/v1/learners/learner05/consent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:3001',
      },
      body: JSON.stringify({
        request_id: randomUUID(),
        granted,
        expected_version: learner.consent.version,
      }),
    });
    assert.equal(r.status, 200);
  };
  await change(true);
  await change(false);
  // Keep long polls alive across revisions. Stopping between phases can
  // leave a receive in flight until its visibility timeout expires.
  const publisher = child('dist/events/main.js', cwd);
  const consumer = child(
    'dist/learning/main.js',
    fileURLToPath(new URL('../../document/', import.meta.url)),
  );
  async function deliver() {
    await wait('reference consumer', async () => {
      const [r] = await db.query(
        "SELECT COUNT(*) AS n FROM lms_outbox o LEFT JOIN document_delivery_test.document_inbox i ON o.event_id=i.event_id WHERE o.event_type='lms.reference.updated' AND (o.published_at IS NULL OR i.processed_at IS NULL)",
      );
      return r[0].n === 0;
    });
  }
  await deliver();
  await db.query("DELETE FROM section WHERE section_id='lifecycle'");
  await assert.rejects(
    sync(),
    (err) =>
      err.code === 1 &&
      err.stdout.includes('section lifecycle') &&
      err.stderr.includes('REMOVALS_PENDING'),
  );
  await run(
    process.execPath,
    ['dist/sync-reference-main.js', '--apply-removals'],
    { cwd, env: { ...env, LMS_DB_USER: 'lms_reader' } },
  );
  const retire = (...args) =>
    run(
      process.execPath,
      ['dist/retire-track-main.js', 'integer-m1', ...args],
      { cwd, env },
    );
  await retire();
  await deliver();
  const [removed] = await db.query(
    "SELECT removed_at, JSON_UNQUOTE(JSON_EXTRACT(payload,'$.title')) AS title FROM document_delivery_test.document_lms_reference WHERE entity_kind='section' AND entity_id='lifecycle'",
  );
  assert(removed[0].removed_at);
  assert.equal(removed[0].title, 'Lifecycle');
  const retired = async () =>
    (
      await db.query(
        "SELECT JSON_EXTRACT(payload,'$.retired_at') AS at_time FROM document_delivery_test.document_lms_reference WHERE entity_kind='track' AND entity_id='integer-m1'",
      )
    )[0][0].at_time;
  assert(await retired());
  await retire('--restore');
  await deliver();
  assert.equal(await retired(), null);
  console.log(
    'PASS reference retirement, removal and restoration through publisher and consumer',
  );
  await stop(publisher);
  await stop(consumer);
  const [source] = await db.query(
    'SELECT entity_kind,entity_id,revision FROM lms_reference_state',
  );
  const [copies] = await db.query(
    'SELECT entity_kind,entity_id,revision,payload FROM document_delivery_test.document_lms_reference',
  );
  assert.equal(source.length, copies.length);
  for (const row of source)
    assert.equal(
      copies.find(
        (c) =>
          c.entity_kind === row.entity_kind && c.entity_id === row.entity_id,
      )?.revision,
      row.revision,
    );
  const learner = copies.find(
    (c) => c.entity_kind === 'learner' && c.entity_id === 'learner05',
  );
  const data =
    typeof learner.payload === 'string'
      ? JSON.parse(learner.payload)
      : learner.payload;
  assert.equal(data.consent.granted, false);
  assert.equal(data.activity_level, undefined);
  const [events] = await db.query(
    "SELECT event_id,payload FROM lms_outbox WHERE event_type='lms.reference.updated' AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.entity_id'))='learner05'",
  );
  const all = events
    .map((e) => ({
      event_id: e.event_id,
      type: 'lms.reference.updated',
      producer: 'lms_api',
      version: 1,
      occurred_at: new Date().toISOString(),
      payload:
        typeof e.payload === 'string' ? JSON.parse(e.payload) : e.payload,
    }))
    .sort((a, b) => b.payload.revision - a.payload.revision);
  // New envelope IDs exercise semantic dedup/ordering, not merely Inbox duplicate handling.
  for (const event of all)
    await receiver.accept(JSON.stringify({ ...event, event_id: randomUUID() }));
  const [latest] = await db.query(
    "SELECT revision,payload FROM document_delivery_test.document_lms_reference WHERE entity_kind='learner' AND entity_id='learner05'",
  );
  assert.equal(latest[0].revision, all[0].payload.revision);
  const conflict = {
    ...all[0],
    event_id: randomUUID(),
    payload: {
      ...all[0].payload,
      data: { ...all[0].payload.data, name: 'conflicting name' },
    },
  };
  await assert.rejects(
    receiver.accept(JSON.stringify(conflict)),
    /REFERENCE_CONTENT_CONFLICT/,
  );
  const [inbox] = await db.query(
    'SELECT COUNT(*) AS n FROM document_delivery_test.document_inbox WHERE event_id=?',
    [conflict.event_id],
  );
  assert.equal(inbox[0].n, 0);
  const newer = {
    ...all[0],
    event_id: randomUUID(),
    payload: { ...all[0].payload, revision: all[0].payload.revision + 1 },
  };
  await db.query(
    "CREATE TRIGGER document_delivery_test.fail_copy BEFORE UPDATE ON document_delivery_test.document_lms_reference FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test copy rollback'",
  );
  try {
    await assert.rejects(receiver.accept(JSON.stringify(newer)));
  } finally {
    await db.query('DROP TRIGGER document_delivery_test.fail_copy');
  }
  const [rolled] = await db.query(
    'SELECT COUNT(*) AS n FROM document_delivery_test.document_inbox WHERE event_id=?',
    [newer.event_id],
  );
  assert.equal(rolled[0].n, 0);
  console.log(
    'PASS: existing reference snapshot, no-op rerun, consent changes -> real SNS/SQS workers -> Document; privacy allowlist, reverse-order revision guard, conflict and copy-failure rollback',
  );
}
