import assert from 'node:assert/strict';
import {
  logRecoveryPageSchema,
  referenceRecoveryPageSchema,
} from '@papers/schemas';

export async function checkRecovery({ db, internal, base, token }) {
  const root = new URL('/internal/v1/', internal);
  const get = async (path, status = 200) => {
    const r = await fetch(new URL(path, root), {
      headers: { Authorization: 'Bearer ' + token },
    });
    assert.equal(r.status, status, path);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    return r.json();
  };
  for (const path of ['reference', 'learning-logs']) {
    assert.equal((await fetch(new URL(path, root))).status, 401);
    assert.equal((await fetch(base + '/internal/v1/' + path)).status, 404);
    await get(path + '?limit=0', 400);
    await get(path + '?cursor=broken', 400);
  }
  await get('reference?entity=unknown', 400);
  await get('reference?limit=501', 400);
  await get('learning-logs?include_detail=0', 400);
  await get('learning-logs?after=invalid', 400);
  await get('learning-logs?limit=1001', 400);
  const first = referenceRecoveryPageSchema.parse(
    await get('reference?entity=track&entity=learner&limit=2'),
  );
  assert.ok(first.next_cursor);
  await get('reference?entity=track&cursor=' + first.next_cursor, 400);
  await get('learning-logs?cursor=' + first.next_cursor, 400);
  const rest = referenceRecoveryPageSchema.parse(
    await get(
      'reference?entity=learner&entity=track&cursor=' + first.next_cursor,
    ),
  );
  const refs = [...first.items, ...rest.items];
  assert.equal(refs.length, 11);
  assert.equal(new Set(refs.map((x) => x.entity_id)).size, 11);
  const [state] = await db.query('SELECT * FROM lms_reference_state');
  const all = referenceRecoveryPageSchema.parse(
    await get('reference?limit=500'),
  );
  assert.equal(all.items.length, state.length);
  for (const item of all.items) {
    const kind = item.data?.kind ?? item.kind;
    assert.equal(
      item.revision,
      state.find(
        (s) => s.entity_id === item.entity_id && s.entity_kind === kind,
      )?.revision,
    );
  }
  const [logs] = await db.query(
    "SELECT payload FROM lms_outbox WHERE event_type='lms.learning_log.recorded' ORDER BY payload->>'$.received_at',log_id",
  );
  assert.ok(logs.length > 1);
  const items = [];
  let cursor;
  do {
    const result = logRecoveryPageSchema.parse(
      await get('learning-logs?limit=1' + (cursor ? '&cursor=' + cursor : '')),
    );
    items.push(...result.items);
    assert.ok(items.length <= logs.length);
    cursor = result.next_cursor;
  } while (cursor);
  assert.deepEqual(
    items.map((i) => i.log),
    logs.map((r) => r.payload),
  );
  assert.ok(items.some((i) => i.detail?.playback));
  assert.ok(items.some((i) => i.detail?.answers));
  const after = items[0].log.received_at;
  const page = await get(
    'learning-logs?include_detail=false&limit=1000&after=' + after,
  );
  assert.deepEqual(
    page.items,
    items
      .filter((i) => i.log.received_at > after)
      .map((i) => ({ log: i.log, detail: null })),
  );
  // Exercise equal millisecond keysets and missing detail without altering later test fixtures.
  const [events] = await db.query(
    "SELECT event_id,payload FROM lms_outbox WHERE event_type='lms.learning_log.recorded' ORDER BY log_id LIMIT 2",
  );
  const tie = '2099-01-01T00:00:01.000Z';
  const path = 'learning-logs?limit=1&after=2099-01-01T00:00:00Z';
  try {
    for (const e of events)
      await db.execute(
        "UPDATE lms_outbox SET payload=JSON_SET(payload,'$.received_at',?) WHERE event_id=?",
        [tie, e.event_id],
      );
    const a = await get(path);
    assert.ok(a.next_cursor);
    const b = await get(path + '&cursor=' + a.next_cursor);
    assert.equal(b.next_cursor, null);
    assert.deepEqual(
      [a.items[0].log.log_id, b.items[0].log.log_id],
      events.map((e) => e.payload.log_id),
    );
    await get(path + '&include_detail=false&cursor=' + a.next_cursor, 400);
    await get(path + '&cursor=' + a.next_cursor + 'x', 400);
  } finally {
    for (const e of events)
      await db.execute('UPDATE lms_outbox SET payload=? WHERE event_id=?', [
        JSON.stringify(e.payload),
        e.event_id,
      ]);
  }
  const detail = items.find((i) => i.detail).log.log_id;
  try {
    await db.execute(
      "UPDATE lms_outbox SET event_type='hidden' WHERE log_id=? AND event_type='lms.learning_detail.recorded'",
      [detail],
    );
    await get('learning-logs?limit=1000', 503);
    await get('learning-logs?include_detail=false');
  } finally {
    await db.execute(
      "UPDATE lms_outbox SET event_type='lms.learning_detail.recorded' WHERE log_id=? AND event_type='hidden'",
      [detail],
    );
  }
  console.log(
    'PASS: private recovery, filters, pagination, cursor binding, reference revisions, exact log replay and optional details',
  );
}
