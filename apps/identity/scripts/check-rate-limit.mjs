import { verifyFixture } from './email-fixture.mjs';
// Isolated local MySQL only. Uses random fixture keys, never exhausts a real IP bucket.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { AuthRateLimiter } from '../dist/rate-limit.js';
const require = createRequire(
  new URL('../../../packages/server/package.json', import.meta.url),
);
const { createPool } = require('mysql2/promise');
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
assert.equal(marker.status, 0, 'local owned database must be running');
assert.equal(marker.stdout.trim(), 'owned');
const username = 'pb_rate_' + randomBytes(6).toString('hex');
const password = randomBytes(32).toString('hex');
const keys = Array.from({ length: 5 }, () => randomBytes(32).toString('hex'));
const adminSql = (input) => {
  const result = spawnSync(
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
  assert.equal(result.status, 0, 'local fixture setup/cleanup failed');
};
const pools = [];
let created = false;
try {
  adminSql(
    `CREATE USER '${username}'@'%' IDENTIFIED BY '${password}'; GRANT SELECT,INSERT,UPDATE,DELETE ON identity.auth_rate_buckets TO '${username}'@'%';`,
  );
  created = true;
  for (let i = 0; i < 2; i++)
    pools.push(
      createPool({
        host: '127.0.0.1',
        allowPublicKeyRetrieval: true,
        port: 33071,
        database: 'identity',
        user: username,
        password,
        connectionLimit: 4,
        timezone: 'Z',
      }),
    );
  const rates = pools.map((pool) => new AuthRateLimiter(pool));
  const attempts = await Promise.allSettled(
    Array.from({ length: 105 }, (_, i) =>
      rates[i % 2].consume('auth-ip', keys[0]),
    ),
  );
  for (const x of attempts.filter((x) => x.status === 'rejected'))
    assert.equal(
      x.reason.getStatus?.(),
      429,
      x.reason.code ?? 'unexpected database error',
    );
  assert.equal(attempts.filter((x) => x.status === 'fulfilled').length, 100);
  for (const x of attempts.filter((x) => x.status === 'rejected'))
    assert.equal(x.reason.getStatus(), 429);
  await rates[1].consume('auth-ip', keys[1]);
  await rates[0].check('auth-ip', keys[1]);
  console.log(
    'PASS SQL: two instances admit exactly 100 concurrent requests; another IP key is independent',
  );

  const failures = await Promise.allSettled(
    Array.from({ length: 12 }, (_, i) =>
      rates[i % 2].consume('login-failure', keys[2]),
    ),
  );
  assert.equal(failures.filter((x) => x.status === 'fulfilled').length, 10);
  await assert.rejects(
    rates[1].check('login-failure', keys[2]),
    (e) => e.getStatus() === 429,
  );
  await rates[1].clear('login-failure', keys[2]);
  await rates[0].check('login-failure', keys[2]);
  await assert.rejects(
    rates[0].check('auth-ip', keys[0]),
    (e) => e.getStatus() === 429,
  );
  console.log(
    'PASS SQL: failure cap shared across instances; clearing failures retains total IP limit',
  );

  await pools[0].execute(
    'UPDATE auth_rate_buckets SET expires_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE key_hash=?',
    [keys[0]],
  );
  await rates[1].consume('auth-ip', keys[0]);
  const [reset] = await pools[1].execute(
    'SELECT count,expires_at>UTC_TIMESTAMP(3) AS active FROM auth_rate_buckets WHERE key_hash=?',
    [keys[0]],
  );
  assert.equal(reset[0].count, 1);
  assert.equal(reset[0].active, 1);
  await rates[0].consume('password-failure', keys[3]);
  await rates[1].clear('password-failure', keys[3]);
  await rates[0].check('password-failure', keys[3]);
  console.log(
    'PASS SQL: expired window renews at one; password failure bucket clears',
  );

  // Real controller path: success must reset failures, failure 10 blocks the next login.
  const origin = 'http://localhost:3960';
  const base = 'http://127.0.0.1:4010/v1';
  const jar = new Map();
  let csrf = '';
  const request = async (path, body) => {
    const response = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        'x-csrf-token': csrf,
        Cookie: [...jar].map(([key, value]) => `${key}=${value}`).join('; '),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    for (const header of response.headers.getSetCookie()) {
      const entry = header.split(';')[0],
        at = entry.indexOf('=');
      jar.set(entry.slice(0, at), entry.slice(at + 1));
    }
    const data = await response.json();
    if (data.csrfToken) csrf = data.csrfToken;
    return { status: response.status, data };
  };
  await request('/auth/me');
  const email = `rate-${randomBytes(8).toString('hex')}@example.test`;
  const emailVerificationId = await verifyFixture(async (p, m, b, status) => {
    const r = await request(p, b);
    assert.equal(r.status, status);
    return r.data;
  }, email);
  let pass = 'Rate-test-password-27';
  assert.equal(
    (
      await request('/auth/signup', {
        email,
        emailVerificationId,
        password: pass,
        name: '제한 검사',
        companyName: '제한 검사 회사',
      })
    ).status,
    201,
  );
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 6; i++)
      assert.equal(
        (await request('/auth/login', { email, password: 'wrong' })).status,
        401,
      );
    assert.equal(
      (await request('/auth/login', { email, password: pass })).status,
      201,
    );
  }
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 6; i++)
      assert.equal(
        (
          await request('/account/password', {
            currentPassword: 'wrong',
            newPassword: pass + 'x',
          })
        ).status,
        400,
      );
    const next = pass + 'x';
    assert.equal(
      (
        await request('/account/password', {
          currentPassword: pass,
          newPassword: next,
        })
      ).status,
      201,
    );
    pass = next;
  }
  for (let i = 0; i < 10; i++)
    assert.equal(
      (await request('/auth/login', { email, password: 'wrong' })).status,
      401,
    );
  const blocked = await request('/auth/login', { email, password: pass });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.data.code, 'AUTH_RATE_LIMIT');
  for (let i = 0; i < 10; i++)
    assert.equal(
      (
        await request('/account/password', {
          currentPassword: 'wrong',
          newPassword: pass + 'x',
        })
      ).status,
      400,
    );
  assert.equal(
    (
      await request('/account/password', {
        currentPassword: pass,
        newPassword: pass + 'x',
      })
    ).status,
    429,
  );
  await request('/auth/logout', {});
  console.log(
    'PASS HTTP: login/password success resets failures; ten failures block the next request',
  );
} finally {
  await Promise.all(pools.map((pool) => pool.end()));
  if (created)
    adminSql(
      `DELETE FROM identity.auth_rate_buckets WHERE key_hash IN (${keys.map((key) => `'${key}'`).join(',')}); DROP USER '${username}'@'%';`,
    );
}
