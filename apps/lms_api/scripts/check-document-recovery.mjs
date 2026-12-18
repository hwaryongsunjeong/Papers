import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { database } from '@papers/server';
import { OutboxPublisher } from '../dist/events/publisher.js';
import { LearningReceiver } from '../../document/dist/learning/receiver.js';
import { receiveAndAcknowledge } from '../../document/dist/learning/delivery.js';

const run = promisify(execFile);
const cwd = fileURLToPath(new URL('../../document/', import.meta.url));
export async function checkDocumentRecovery({ db, internal, token, env }) {
  assert.equal(env.LMS_DB_NAME, 'lms_test');
  assert.equal(env.LMS_DB_HOST, '127.0.0.1');
  const config = {
    DOCUMENT_DB_HOST: env.LMS_DB_HOST,
    DOCUMENT_DB_PORT: env.LMS_DB_PORT,
    DOCUMENT_DB_NAME: 'document_recovery_test',
    DOCUMENT_DB_USER: 'root',
    DOCUMENT_DB_PASSWORD: env.LMS_DB_PASSWORD,
    LMS_INTERNAL_URL: new URL(internal).origin,
    LMS_DOCUMENT_TOKEN: token,
  };
  await db.query('CREATE DATABASE document_recovery_test');
  await run(process.execPath, ['dist/migrate-v2.js'], {
    cwd,
    env: { ...env, ...config },
  });
  await db.query("CREATE USER 'restore_test'@'%' IDENTIFIED BY ?", [
    env.LMS_DB_PASSWORD,
  ]);
  for (const table of [
    'document_learning_log',
    'document_learning_detail',
    'document_lms_reference',
    'document_inbox',
  ]) {
    await db.query(
      'GRANT SELECT,INSERT,UPDATE ON document_recovery_test.' +
        table +
        " TO 'restore_test'@'%'",
    );
  }
  config.DOCUMENT_DB_USER = 'restore_test';
  const cli = async (...args) =>
    JSON.parse(
      (
        await run(
          process.execPath,
          ['dist/learning/recover-main.js', '--limit', '7', ...args],
          { cwd, env: { ...env, ...config }, timeout: 30000 },
        )
      ).stdout,
    );
  const keys = Object.keys({ ...config, ...env }).filter(
    (k) => k.startsWith('DOCUMENT_DB_') || k.startsWith('LMS_DB_'),
  );
  const saved = new Map(keys.map((k) => [k, process.env[k]]));
  for (const k of keys) process.env[k] = config[k] ?? env[k];
  const source = database('lms'),
    dest = database('document');
  try {
    const events = [];
    const publisher = new OutboxPublisher(source, async (event) => {
      events.push(event);
    });
    for (;;) {
      const status = await publisher.runOnce();
      if (status === 'idle') break;
      assert.equal(status, 'published');
    }
    const byType = (type) => events.filter((e) => e.type === 'lms.' + type);
    const logs = byType('learning_log.recorded'),
      details = byType('learning_detail.recorded');
    assert.ok(details.length >= 2);
    const refs = byType('reference.updated');
    const learner = refs
      .filter((e) => e.payload.entity_id === 'learner05')
      .sort((a, b) => b.payload.revision - a.payload.revision);
    assert.ok(learner.length >= 2);
    const receiver = new LearningReceiver(dest);
    const deliver = async (e) =>
      receiveAndAcknowledge(receiver, JSON.stringify(e), async () => {});
    const count = async (table) =>
      Number((await dest.query('SELECT COUNT(*) AS n FROM ' + table))[0][0].n);
    const snap = async () =>
      Promise.all(
        [
          'document_learning_log',
          'document_learning_detail',
          'document_lms_reference',
          'document_inbox',
        ].map(count),
      );
    const d = details[0],
      l = logs.find((e) => e.payload.log_id === d.payload.log_id);
    assert.equal(await deliver(d), 'stored');
    assert.equal(await deliver(d), 'duplicate');
    await deliver(l);
    await deliver(learner[0]);
    await deliver(learner[1]);
    assert.deepEqual(await snap(), [1, 1, 1, 4]);
    // A missing projection with a processed Inbox cannot be repaired by ordinary redelivery.
    await db.query(
      'DELETE FROM document_recovery_test.document_learning_log WHERE log_id=?',
      [l.payload.log_id],
    );
    assert.equal(await deliver(l), 'duplicate');
    const track = refs.find((e) => e.payload.data?.kind === 'track').payload;
    const removed = {
      kind: 'track',
      entity_id: track.entity_id,
      revision: track.revision + 1,
      removed_at: new Date().toISOString(),
    };
    await db.query(
      "UPDATE lms_reference_state SET revision=?,removed_at=UTC_TIMESTAMP(3) WHERE entity_kind='track' AND entity_id=?",
      [removed.revision, track.entity_id],
    );
    await db.query(
      "INSERT INTO lms_outbox(event_id,event_type,payload) VALUES(?,'lms.reference.updated',?)",
      [randomUUID(), JSON.stringify(removed)],
    );
    const dry = await cli();
    assert.equal(dry.mode, 'dry-run');
    assert.deepEqual(await snap(), [0, 1, 1, 4]);
    const result = await cli('--apply');
    assert.equal(result.logs, logs.length);
    assert.equal(result.details, details.length);
    assert.ok(result.pages > 2);
    const expected = [logs.length, details.length, dry.references, 4];
    assert.deepEqual(await snap(), expected);
    const [deleted] = await dest.query(
      "SELECT revision,removed_at FROM document_lms_reference WHERE entity_kind='track' AND entity_id=?",
      [track.entity_id],
    );
    assert.ok(deleted[0].removed_at);
    assert.equal(deleted[0].revision, removed.revision);
    const [current] = await dest.query(
      "SELECT revision FROM document_lms_reference WHERE entity_kind='learner' AND entity_id='learner05'",
    );
    assert.equal(current[0].revision, learner[0].payload.revision);
    await cli('--apply');
    assert.deepEqual(await snap(), expected);
    // Replaying the original queue events also checks field order and payload hashes.
    for (const e of [...details, ...logs, ...refs].reverse()) await deliver(e);
    assert.deepEqual((await snap()).slice(0, 3), expected.slice(0, 3));
    await assert.rejects(
      deliver({
        ...l,
        event_id: randomUUID(),
        payload: {
          ...l.payload,
          progress_status: (l.payload.progress_status + 1) % 101,
        },
      }),
      /LOG_CONTENT_CONFLICT/,
    );
    await db.query(
      "UPDATE document_recovery_test.document_learning_detail SET source_hash=REPEAT('a',64) WHERE log_id=?",
      [d.payload.log_id],
    );
    await db.query(
      'DELETE FROM document_recovery_test.document_learning_log WHERE log_id=?',
      [d.payload.log_id],
    );
    await assert.rejects(cli('--apply', '--scope', 'logs'), (e) =>
      e.stderr.includes('LOG_CONTENT_CONFLICT'),
    );
    assert.equal(await count('document_learning_log'), logs.length - 1);
    await db.query(
      'DELETE FROM document_recovery_test.document_learning_detail WHERE log_id=?',
      [d.payload.log_id],
    );
    await cli('--apply', '--scope', 'logs');
    assert.deepEqual((await snap()).slice(0, 3), expected.slice(0, 3));
    console.log(
      'PASS: Document HTTP recovery, dry run, lost copies, reverse delivery, duplicate Inbox, tombstones, conflict rollback and retry',
    );
  } finally {
    await Promise.all([source.end(), dest.end()]);
    for (const [k, v] of saved)
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
  }
}
