// Requires a migrated Document database. Uses isolated Outbox rows, never SNS.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { database } from '@papers/server';
import { DocumentOutboxPublisher } from '../dist/events/publisher.js';
const db = database('document');
const ids = [];
const payload = (id) => ({
  document_id: id,
  version: 1,
  change: 'created',
  department_key: 'service',
  kind: 'general',
  status: 'draft',
  deleted: false,
});
async function insert(patch = {}, aggregate) {
  const id = randomUUID(),
    doc = randomUUID();
  ids.push(id);
  await db.execute(
    'INSERT INTO document_outbox(event_id,event_type,aggregate_id,payload) VALUES (?,?,?,?)',
    [
      id,
      'document.document.changed',
      aggregate ?? doc,
      JSON.stringify({ ...payload(doc), ...patch }),
    ],
  );
  return id;
}
async function row(id) {
  const [rows] = await db.execute(
    'SELECT * FROM document_outbox WHERE event_id=?',
    [id],
  );
  return rows[0];
}
try {
  const calls = [];
  const publisher = new DocumentOutboxPublisher(db, async (e) => {
    calls.push(e);
  });
  const concurrent = await insert();
  const outcomes = await Promise.all(
    Array.from({ length: 4 }, () => publisher.runOnce(concurrent)),
  );
  assert.equal(outcomes.filter((x) => x === 'published').length, 1);
  assert.equal(calls.length, 1);
  assert.ok((await row(concurrent)).published_at);
  assert.equal(await publisher.runOnce(concurrent), 'idle');
  console.log('PASS concurrent claim and published rows excluded');

  const failed = await insert();
  const failing = new DocumentOutboxPublisher(db, async () => {
    throw new Error('simulated transport failure');
  });
  assert.equal(await failing.runOnce(failed), 'retry');
  let state = await row(failed);
  assert.equal(state.published_at, null);
  assert.equal(state.last_error_code, 'PUBLISH_FAILED');
  assert.equal(state.lease_token, null);
  assert.equal(await publisher.runOnce(failed), 'idle');
  await db.execute(
    'UPDATE document_outbox SET available_at=UTC_TIMESTAMP(3) WHERE event_id=?',
    [failed],
  );
  assert.equal(await publisher.runOnce(failed), 'published');
  assert.equal(calls.at(-1).event_id, failed);
  console.log('PASS failed publish backoff and same-ID recovery');

  for (const [patch, aggregate] of [
    [{ body: 'must never be published' }],
    [{ deleted: true }],
    [{}, randomUUID()],
  ]) {
    const invalid = await insert(patch, aggregate);
    const before = calls.length;
    assert.equal(await publisher.runOnce(invalid), 'blocked');
    assert.equal(calls.length, before);
    assert.equal((await row(invalid)).last_error_code, 'INVALID_EVENT');
    assert.equal(await publisher.runOnce(invalid), 'idle');
  }
  console.log('PASS invalid, private, mismatched payloads quarantined');

  const expired = await insert();
  await db.execute(
    'UPDATE document_outbox SET lease_token=?,leased_until=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 60 SECOND) WHERE event_id=?',
    [randomUUID(), expired],
  );
  assert.equal(await publisher.runOnce(expired), 'idle');
  await db.execute(
    'UPDATE document_outbox SET leased_until=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE event_id=?',
    [expired],
  );
  assert.equal(await publisher.runOnce(expired), 'published');
  console.log('PASS live lease exclusion and expired lease recovery');

  const uncertain = await insert();
  let failAck = true;
  const proxy = {
    getConnection: db.getConnection.bind(db),
    execute: async (sql, args) => {
      if (
        failAck &&
        sql.startsWith('UPDATE document_outbox SET published_at')
      ) {
        failAck = false;
        throw new Error('simulated post-SNS DB failure');
      }
      return db.execute(sql, args);
    },
  };
  const accepted = [];
  const uncertainPublisher = new DocumentOutboxPublisher(proxy, async (e) =>
    accepted.push(e),
  );
  await assert.rejects(uncertainPublisher.runOnce(uncertain));
  assert.equal((await row(uncertain)).published_at, null);
  await db.execute(
    'UPDATE document_outbox SET leased_until=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE event_id=?',
    [uncertain],
  );
  assert.equal(await uncertainPublisher.runOnce(uncertain), 'published');
  assert.equal(accepted.length, 2);
  assert.deepEqual(accepted[0], accepted[1]);
  console.log('PASS post-SNS DB failure redelivers identical envelope');

  const stolen = await insert();
  const stalePublisher = new DocumentOutboxPublisher(db, async () => {
    await db.execute(
      'UPDATE document_outbox SET lease_token=? WHERE event_id=?',
      [randomUUID(), stolen],
    );
  });
  assert.equal(await stalePublisher.runOnce(stolen), 'lease_lost');
  assert.equal((await row(stolen)).published_at, null);
  console.log('PASS stale worker cannot acknowledge another lease');
} finally {
  for (const id of ids)
    await db.execute('DELETE FROM document_outbox WHERE event_id=?', [id]);
  await db.end();
}
