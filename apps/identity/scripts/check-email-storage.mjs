// Isolated, owned local MySQL only. Faults are injected through a test Mailer,
// never through a public API flag. Random fixtures and temporary DB credentials.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { EmailVerification } from '../dist/email-verification.js';
import { AuthRateLimiter } from '../dist/rate-limit.js';
const { createPool } = createRequire(
  new URL('../../../packages/server/package.json', import.meta.url),
)('mysql2/promise');
const container = 'papers-local-mysql';
const marker = spawnSync(
  'docker',
  [
    'inspect',
    '--format',
    '{{index .Config.Labels "papers.local.runtime"}}',
    container,
  ],
  { encoding: 'utf8' },
);
assert.equal(marker.stdout.trim(), 'owned');
const sql = (input) => {
  const r = spawnSync(
    'docker',
    [
      'exec',
      '-i',
      container,
      'sh',
      '-c',
      'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --protocol=socket -uroot',
    ],
    { input, encoding: 'utf8' },
  );
  assert.equal(r.status, 0, 'fixture SQL failed');
};
const username = 'pb_mail_' + randomBytes(6).toString('hex'),
  password = randomBytes(32).toString('hex'),
  prefix = randomUUID();
const key = randomBytes(32).toString('hex');
const flows = [];
let pool;
const errorCode = (code) => (e) => e.getResponse?.().code === code;
try {
  sql(
    `CREATE USER '${username}'@'%' IDENTIFIED BY '${password}'; GRANT SELECT ON identity.users TO '${username}'@'%'; GRANT SELECT,INSERT,UPDATE,DELETE ON identity.signup_email_verifications TO '${username}'@'%'; GRANT SELECT,INSERT,UPDATE,DELETE ON identity.auth_rate_buckets TO '${username}'@'%';`,
  );
  pool = createPool({
    host: '127.0.0.1',
    port: 33071,
    user: username,
    password,
    database: 'identity',
    allowPublicKeyRetrieval: true,
    dateStrings: true,
    timezone: 'Z',
  });
  const limiter = new AuthRateLimiter(pool);
  let mail,
    deferred,
    failSend = false;
  const mailer = {
    delivery: 'local',
    close() {},
    async send(m) {
      mail = m;
      if (failSend) throw new Error('private provider details');
      if (deferred) await deferred;
    },
  };
  const service = new EmailVerification(pool, limiter, mailer, () => key);
  const req = { headers: {}, ip: prefix };
  const res = {
    cookie(k, v) {
      req.headers.cookie = `${k}=${v}`;
      flows.push(createHash('sha256').update(v).digest('hex'));
    },
  };
  const email = prefix + '@example.test';
  const first = await service.request(req, res, email);
  await pool.execute(
    'UPDATE signup_email_verifications SET expires_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE challenge_id=?',
    [first.challengeId],
  );
  await assert.rejects(
    service.verify(req, first.challengeId, mail.code),
    errorCode('EMAIL_VERIFICATION_EXPIRED'),
  );
  console.log('PASS expired code rejected');
  await pool.execute(
    "UPDATE auth_rate_buckets SET expires_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE scope='email-cooldown' AND key_hash=?",
    [createHash('sha256').update(email).digest('hex')],
  );
  const second = await service.request(req, res, email),
    good = mail.code;
  await assert.rejects(
    service.verify(req, first.challengeId, good),
    errorCode('EMAIL_VERIFICATION_EXPIRED'),
  );
  await service.verify(req, second.challengeId, good);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await service.consume(conn, req, second.challengeId, email);
    await conn.rollback();
  } finally {
    conn.release();
  }
  assert.equal((await service.status(req)).state, 'verified');
  await pool.execute(
    'UPDATE signup_email_verifications SET verified_until=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE challenge_id=?',
    [second.challengeId],
  );
  await assert.rejects(
    service.consume(pool, req, second.challengeId, email),
    errorCode('EMAIL_VERIFICATION_EXPIRED'),
  );
  console.log(
    'PASS resend invalidates old ID, rollback preserves proof, expired grant rejected',
  );
  failSend = true;
  await assert.rejects(
    service.request(req, res, 'failure-' + email),
    errorCode('MAIL_UNAVAILABLE'),
  );
  assert.equal((await service.status(req)).state, 'failed');
  await assert.rejects(
    service.verify(req, mail.challengeId, mail.code),
    errorCode('EMAIL_VERIFICATION_EXPIRED'),
  );
  console.log('PASS delivery failure never authorizes signup');
  failSend = false;
  let release;
  deferred = new Promise((r) => (release = r));
  const older = service.request(req, res, 'older-' + email);
  // Synchronize on Mailer entry without printing the OTP.
  for (let i = 0; i < 100 && mail.email !== 'older-' + email; i++)
    await new Promise((r) => setTimeout(r, 10));
  assert.equal(mail.email, 'older-' + email);
  deferred = undefined;
  const newer = await service.request(req, res, 'newer-' + email),
    newCode = mail.code;
  const oldResult = assert.rejects(
    older,
    errorCode('EMAIL_VERIFICATION_EXPIRED'),
  );
  release();
  await oldResult;
  assert.equal((await service.status(req)).challengeId, newer.challengeId);
  await service.verify(req, newer.challengeId, newCode);
  const consume = async () => {
    const c = await pool.getConnection();
    try {
      await c.beginTransaction();
      await service.consume(c, req, newer.challengeId, 'newer-' + email);
      await c.commit();
    } catch (e) {
      await c.rollback();
      throw e;
    } finally {
      c.release();
    }
  };
  const results = await Promise.allSettled([consume(), consume()]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(
    results.filter(
      (r) =>
        r.status === 'rejected' &&
        errorCode('EMAIL_VERIFICATION_EXPIRED')(r.reason),
    ).length,
    1,
  );
  console.log(
    'PASS late delivery cannot overwrite newer challenge; concurrent consumption succeeds once',
  );
} finally {
  if (pool) {
    for (const flow of new Set(flows))
      await pool.execute(
        'DELETE FROM signup_email_verifications WHERE flow_hash=?',
        [flow],
      );
    await pool.end();
  }
  sql(`DROP USER IF EXISTS '${username}'@'%';`);
}
