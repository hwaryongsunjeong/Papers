import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { checkReviews } from './check-reviews.mjs';
export async function checkReviewDelivery({
  db,
  base,
  receiver,
  child,
  stop,
  wait,
  inspectQueues,
}) {
  const { track } = await checkReviews({ db, base });
  const [events] = await db.query(
    "SELECT event_id,payload,created_at FROM lms_outbox WHERE event_type='lms.review.changed'",
  );
  const envelopes = events.map((e) => ({
    event_id: e.event_id,
    type: 'lms.review.changed',
    version: 1,
    producer: 'lms_api',
    occurred_at: new Date(e.created_at).toISOString(),
    payload: typeof e.payload === 'string' ? JSON.parse(e.payload) : e.payload,
  }));
  // Accept latest first to exercise out-of-order behavior before workers consume every version.
  const last = envelopes
    .filter((e) => e.payload.user_id === 'learner01')
    .sort((a, b) => b.payload.source_version - a.payload.source_version)[0];
  const firstDelivery = { ...last, event_id: randomUUID() };
  await receiver.accept(JSON.stringify(firstDelivery));
  assert.equal(
    await receiver.accept(JSON.stringify(firstDelivery)),
    'duplicate',
  );
  const conflict = {
    ...last,
    event_id: randomUUID(),
    payload: { ...last.payload, text: '동일 버전 다른 내용' },
  };
  await assert.rejects(
    receiver.accept(JSON.stringify(conflict)),
    /REVIEW_CONTENT_CONFLICT/,
  );
  const badIdentity = {
    ...last,
    event_id: randomUUID(),
    payload: {
      ...last.payload,
      source_version: last.payload.source_version + 1,
      user_id: 'learner02',
    },
  };
  await assert.rejects(
    receiver.accept(JSON.stringify(badIdentity)),
    /REVIEW_IDENTITY_CONFLICT/,
  );
  const failed = {
    ...last,
    event_id: randomUUID(),
    payload: {
      ...last.payload,
      source_version: last.payload.source_version + 1,
    },
  };
  await db.query(
    "CREATE TRIGGER document_delivery_test.fail_review_copy BEFORE UPDATE ON document_delivery_test.document_lms_review FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test rollback'",
  );
  try {
    await assert.rejects(receiver.accept(JSON.stringify(failed)));
  } finally {
    await db.query('DROP TRIGGER document_delivery_test.fail_review_copy');
  }
  for (const e of [conflict, badIdentity, failed]) {
    const [r] = await db.query(
      'SELECT COUNT(*) AS n FROM document_delivery_test.document_inbox WHERE event_id=?',
      [e.event_id],
    );
    assert.equal(r[0].n, 0);
  }
  const publisher = child(
    'dist/events/main.js',
    fileURLToPath(new URL('..', import.meta.url)),
  );
  await wait('review publish', async () => {
    const [r] = await db.query(
      'SELECT COUNT(*) AS n FROM lms_outbox WHERE published_at IS NULL',
    );
    return r[0].n === 0;
  });
  await stop(publisher);
  const consumer = child(
    'dist/learning/main.js',
    fileURLToPath(new URL('../../document/', import.meta.url)),
  );
  try {
    await wait('review consume', async () => {
      const [r] = await db.query(
        "SELECT COUNT(*) AS n FROM lms_outbox o LEFT JOIN document_delivery_test.document_inbox i ON i.event_id=o.event_id WHERE o.event_type='lms.review.changed' AND i.processed_at IS NULL",
      );
      return r[0].n === 0;
    });
  } catch (error) {
    const [counts] = await db.query(
      'SELECT o.event_type,COUNT(*) AS total,SUM(o.published_at IS NOT NULL) AS published,SUM(i.processed_at IS NOT NULL) AS consumed FROM lms_outbox o LEFT JOIN document_delivery_test.document_inbox i ON i.event_id=o.event_id GROUP BY o.event_type',
    );
    console.error(
      'Delivery diagnostic',
      JSON.stringify(counts),
      'worker exit',
      consumer.exitCode,
      consumer.signalCode,
    );
    await inspectQueues();
    throw error;
  }
  await stop(consumer);
  const [mismatch] = await db.query(
    `SELECT COUNT(*) AS n FROM course_review r LEFT JOIN document_delivery_test.document_lms_review d ON d.review_id=r.review_id WHERE d.review_id IS NULL OR d.source_version<>r.version OR d.rating<>r.rating OR d.text<>r.text OR d.completed_at_review<>r.completed_at_review OR NOT(d.analysis<=>r.analysis) OR NOT(d.mentions<=>r.mentions)`,
  );
  assert.equal(mismatch[0].n, 0);
  const [count] = await db.query(
    'SELECT COUNT(*) AS n FROM document_delivery_test.document_lms_review WHERE track_id=?',
    [track],
  );
  assert.equal(count[0].n, 5);
  console.log(
    'PASS: review API -> Outbox -> actual SNS/SQS worker -> Document; latest-first delivery, immutable identity, dedup, conflicts, copy/Inbox rollback and exact source copies',
  );
}
