import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
export async function checkConsent({ db, base, env, start, port, wait }) {
  const id = 'learner05';
  const get = async () => {
    const r = await fetch(base + '/v1/learners/' + id);
    assert.equal(r.status, 200);
    return r.json();
  };
  const post = async (
    input,
    status = 200,
    origin = 'http://localhost:3001',
    user = id,
  ) => {
    const r = await fetch(base + '/v1/learners/' + user + '/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(input),
    });
    assert.equal(r.status, status, await r.clone().text());
    return r.json();
  };
  const before = await get();
  const input = {
    request_id: randomUUID(),
    granted: !before.consent.granted,
    expected_version: before.consent.version,
  };
  await post({ ...input, guardian_email: 'overwrite@example.com' }, 400);
  await post(input, 403, 'https://bad.example');
  await post(input, 404, 'http://localhost:3001', 'missing');
  const counts = async () =>
    (
      await db.query(
        "SELECT (SELECT COUNT(*) FROM guardian_consent_history) AS history, (SELECT COUNT(*) FROM lms_outbox WHERE event_type='lms.reference.updated') AS events, (SELECT MAX(revision) FROM lms_reference_state WHERE entity_kind='learner' AND entity_id='learner05') AS revision",
      )
    )[0][0];
  const originalCounts = await counts();
  const unchanged = {
    ...input,
    request_id: randomUUID(),
    granted: before.consent.granted,
  };
  assert.deepEqual(await post(unchanged), before);
  assert.deepEqual(await post(unchanged), before);
  assert.deepEqual(await counts(), originalCounts);
  const saved = await Promise.all([post(input), post(input)]);
  assert.equal(saved[0].consent.version, input.expected_version + 1);
  assert.equal(saved[1].consent.version, input.expected_version + 1);
  assert.equal(saved[0].guardian_email, undefined);
  await post({ ...input, granted: !input.granted }, 409);
  await post({ ...input, request_id: randomUUID() }, 409);
  const [history] = await db.query(
    'SELECT COUNT(*) AS n FROM guardian_consent_history WHERE request_id=?',
    [input.request_id],
  );
  assert.equal(history[0].n, 1);
  // Two distinct writes using the same version: exactly one succeeds.
  const race = await Promise.all(
    [1, 2].map(() =>
      fetch(base + '/v1/learners/' + id + '/consent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3001',
        },
        body: JSON.stringify({
          request_id: randomUUID(),
          granted: !input.granted,
          expected_version: saved[0].consent.version,
        }),
      }),
    ),
  );
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  const current = await get();
  assert.deepEqual(await post(input), current);
  assert.equal(current.consent.version, before.consent.version + 2);
  assert.equal((await counts()).events, originalCounts.events + 2);
  const failed = {
    request_id: randomUUID(),
    granted: !current.consent.granted,
    expected_version: current.consent.version,
  };
  await db.query(
    "CREATE TRIGGER fail_reference BEFORE INSERT ON lms_outbox FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test rollback'",
  );
  try {
    await post(failed, 503);
  } finally {
    await db.query('DROP TRIGGER fail_reference');
  }
  assert.deepEqual((await get()).consent, current.consent);
  const [rolled] = await db.query(
    'SELECT COUNT(*) AS n FROM guardian_consent_history WHERE request_id=?',
    [failed.request_id],
  );
  assert.equal(rolled[0].n, 0);
  await post(failed);
  // Two learners can contend for the same globally unique request ID.
  const shared = randomUUID();
  const learners = await Promise.all(
    ['learner03', 'learner04'].map(async (user) =>
      (await fetch(base + '/v1/learners/' + user)).json(),
    ),
  );
  const results = await Promise.all(
    learners.map((learner) =>
      fetch(base + '/v1/learners/' + learner.user_id + '/consent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3001',
        },
        body: JSON.stringify({
          request_id: shared,
          granted: !learner.consent.granted,
          expected_version: learner.consent.version,
        }),
      }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const loser = results.findIndex((r) => r.status === 409);
  assert.equal((await results[loser].json()).code, 'REQUEST_CONFLICT');
  const unmodified = await (
    await fetch(base + '/v1/learners/' + learners[loser].user_id)
  ).json();
  assert.deepEqual(unmodified.consent, learners[loser].consent);
  const winner = await results[1 - loser].json();
  await post(
    {
      request_id: randomUUID(),
      granted: !winner.consent.granted,
      expected_version: winner.consent.version,
    },
    200,
    undefined,
    winner.user_id,
  );
  // Read-only internal listener: rejects missing/wrong keys; public routes never expose email.
  const internalPort = await port(),
    token = randomBytes(32).toString('hex');
  await db.query("CREATE USER 'consent_reader'@'%' IDENTIFIED BY ?", [
    env.LMS_DB_PASSWORD,
  ]);
  await db.query("GRANT SELECT ON lms_test.learner TO 'consent_reader'@'%'");
  await db.query(
    "GRANT SELECT ON lms_test.guardian_consent TO 'consent_reader'@'%'",
  );
  for (const table of ['lms_outbox', 'lms_reference_state'])
    await db.query(
      'GRANT SELECT ON lms_test.' + table + " TO 'consent_reader'@'%'",
    );
  const proc = start('node', ['dist/internal-main.js'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: {
      ...env,
      LMS_DB_USER: 'consent_reader',
      LMS_INTERNAL_PORT: String(internalPort),
      LMS_DOCUMENT_TOKEN: token,
    },
  });
  const internal =
    'http://127.0.0.1:' +
    internalPort +
    '/internal/v1/learners/' +
    id +
    '/consent';
  await wait('internal consent', async () => {
    try {
      return (await fetch(internal)).status === 401;
    } catch {
      return false;
    }
  });
  assert.equal(
    (await fetch(internal, { headers: { Authorization: 'Bearer wrong' } }))
      .status,
    401,
  );
  const r = await fetch(internal, {
    headers: { Authorization: 'Bearer ' + token },
  });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  const consent = await r.json();
  assert.equal(consent.guardian_email, 'parent05@example.com');
  assert.equal(consent.granted, failed.granted);
  assert.equal(
    (
      await fetch(base + '/internal/v1/learners/' + id + '/consent', {
        headers: { Authorization: 'Bearer ' + token },
      })
    ).status,
    404,
  );
  assert.equal(
    (await fetch('http://127.0.0.1:' + internalPort + '/v1/learners')).status,
    404,
  );
  const { checkRecovery } = await import('./check-recovery.mjs');
  await checkRecovery({ db, internal, base, token });
  if (process.env.LMS_TEST_RECOVERY === '1') {
    const { checkDocumentRecovery } =
      await import('./check-document-recovery.mjs');
    await checkDocumentRecovery({ db, internal, token, env });
  }
  const done = new Promise((resolve) => proc.once('exit', resolve));
  proc.kill('SIGTERM');
  await done;
  console.log(
    'PASS: consent masking, origin/input validation, duplicate requests, stale/concurrent conflicts, atomic history/outbox rollback, private current-consent API',
  );
}
