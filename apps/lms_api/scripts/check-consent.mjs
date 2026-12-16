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
    [true, false].map((granted) =>
      fetch(base + '/v1/learners/' + id + '/consent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3001',
        },
        body: JSON.stringify({
          request_id: randomUUID(),
          granted,
          expected_version: saved[0].consent.version,
        }),
      }),
    ),
  );
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  const current = await get();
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
  const done = new Promise((resolve) => proc.once('exit', resolve));
  proc.kill('SIGTERM');
  await done;
  console.log(
    'PASS: consent masking, origin/input validation, duplicate requests, stale/concurrent conflicts, atomic history/outbox rollback, private current-consent API',
  );
}
