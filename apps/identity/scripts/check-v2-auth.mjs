// Disposable local integration environment. Never reads .env or uses an existing DB.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:net';
import { pathToFileURL } from 'node:url';
import { authSessionSchema, authErrorSchema } from '@papers/schemas';
import { AccountRetirement } from '../dist/modules/auth/retirement.js';
import { hashPassword } from '../dist/auth.js';

const runFile = promisify(execFile);
async function exec(command, args, options = {}) {
  try {
    return await runFile(command, args, { timeout: 15_000, ...options });
  } catch (error) {
    // execFile errors include command arguments, which can contain generated credentials.
    throw new Error(
      `${command} ${args[0]} failed (${error.killed ? 'timeout' : (error.code ?? 'unknown')}).`,
    );
  }
}
async function waitFor(label, probe, timeoutMs = 180_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await probe()) return;
    await delay(1000);
  }
  throw new Error(`${label} readiness timed out after ${timeoutMs / 1000}s.`);
}
const require = createRequire(import.meta.resolve('@papers/server'));
const mysql = require('mysql2/promise');
const container = 'papers-auth-test-' + randomBytes(5).toString('hex');
const dbPassword = randomBytes(24).toString('hex');
const browserModule = process.env.AUTH_TEST_PLAYWRIGHT_MODULE;
const webPort = browserModule ? await freePort() : 3960;
const origin = 'http://127.0.0.1:' + webPort;
const image = process.env.AUTH_TEST_MYSQL_IMAGE ?? 'mysql:8.4';
let server,
  web,
  browser,
  db,
  started = false;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function freePort() {
  const probe = createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}
try {
  await exec(
    'docker',
    [
      'run',
      '--detach',
      '--rm',
      '--name',
      container,
      '--publish',
      '127.0.0.1::3306',
      '--health-cmd',
      'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=TCP -h127.0.0.1 -uroot --batch --skip-column-names -e "SELECT 1" >/dev/null 2>&1',
      '--health-interval',
      '2s',
      '--health-timeout',
      '5s',
      '--health-start-period',
      '30s',
      '--health-retries',
      '60',
      '--env',
      'MYSQL_ROOT_PASSWORD=' + dbPassword,
      '--env',
      'MYSQL_DATABASE=identity_auth_test',
      image,
    ],
    { timeout: 120_000 },
  );
  started = true;
  const { stdout } = await exec('docker', ['port', container, '3306/tcp']);
  const dbPort = Number(stdout.trim().split(':').at(-1));
  await waitFor('MySQL TCP health', async () => {
    const { stdout } = await exec('docker', [
      'inspect',
      '--format',
      '{{json .State}}',
      container,
    ]);
    const state = JSON.parse(stdout);
    if (!state.Running || state.OOMKilled)
      throw new Error(
        `Test MySQL stopped (exit=${state.ExitCode}, OOM=${state.OOMKilled}).`,
      );
    return state.Health?.Status === 'healthy';
  });
  let lastConnectionError;
  try {
    await waitFor(
      'MySQL host connection',
      async () => {
        try {
          db = await mysql.createConnection({
            host: '127.0.0.1',
            port: dbPort,
            user: 'root',
            password: dbPassword,
            database: 'identity_auth_test',
            timezone: 'Z',
            dateStrings: true,
            connectTimeout: 5000,
            allowPublicKeyRetrieval: true,
          });
          await db.query('SELECT 1');
          return true;
        } catch (error) {
          if (db) db.destroy();
          db = undefined;
          lastConnectionError = error.code;
          return false;
        }
      },
      30_000,
    );
  } catch {
    throw new Error(
      `MySQL container is healthy but host connection failed (${lastConnectionError}).`,
    );
  }
  console.log('Ready: Docker, MySQL TCP health and host SELECT 1.');
  assert.ok(db, 'disposable MySQL did not start');
  for (const name of (
    await readdir(new URL('../migrations-v2/', import.meta.url))
  )
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    const sql = await readFile(
      new URL('../migrations-v2/' + name, import.meta.url),
      'utf8',
    );
    for (const statement of sql
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean))
      await db.query(statement);
  }
  const id = randomUUID();
  const initial = 'Temporary1!';
  await db.execute(
    "INSERT INTO app_user (id,name,login_id,role,password_hash) VALUES (?,?,?,'ADMIN',?)",
    [id, '관리자', 'admin@example.com', await hashPassword(initial)],
  );
  await assert.rejects(
    db.execute(
      "INSERT INTO app_user (id,name,login_id,role,password_hash) VALUES (?,?,?,'ADMIN',?)",
      [randomUUID(), '추가 관리자', 'another@example.com', 'unused'],
    ),
    (e) => e.code === 'ER_DUP_ENTRY',
  );
  await assert.rejects(
    db.execute(
      "INSERT INTO app_user (id,name,login_id,role,dept_key,password_hash) VALUES (?,?,?,'STAFF',NULL,?)",
      [randomUUID(), '직원', 'staff@example.com', 'unused'],
    ),
  );
  const port = await freePort();
  server = spawn(process.execPath, ['dist/main.js'], {
    cwd: new URL('..', import.meta.url),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      IDENTITY_API_MODE: 'v2',
      IDENTITY_IDEMPOTENCY_HMAC_KEY: randomBytes(32).toString('hex'),
      WEB_ORIGIN: origin,
      HOST: '127.0.0.1',
      PORT: String(port),
      IDENTITY_DB_HOST: '127.0.0.1',
      IDENTITY_DB_PORT: String(dbPort),
      IDENTITY_DB_USER: 'root',
      IDENTITY_DB_PASSWORD: dbPassword,
      IDENTITY_DB_NAME: 'identity_auth_test',
    },
    stdio: 'ignore',
  });
  const base = 'http://127.0.0.1:' + port;
  async function request(
    path,
    { method = 'GET', body, cookie, csrf, key, requestOrigin = origin } = {},
  ) {
    const response = await fetch(base + path, {
      signal: AbortSignal.timeout(10_000),
      method,
      headers: {
        Origin: requestOrigin,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(cookie ? { Cookie: cookie } : {}),
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = response.status === 204 ? undefined : await response.json();
    if (!response.ok) authErrorSchema.parse(data);
    return { status: response.status, data, headers: response.headers };
  }
  await waitFor(
    'Identity API',
    async () => {
      if (server.exitCode !== null)
        throw new Error(`Identity exited (${server.exitCode}).`);
      try {
        return (await request('/v2/auth/me')).status === 401;
      } catch {
        return false;
      }
    },
    30_000,
  );
  assert.equal((await request('/v2/auth/me')).status, 401);
  assert.equal((await request('/v1/auth/me')).status, 404);
  const login = async (password = initial) => {
    const result = await request('/v2/auth/login', {
      method: 'POST',
      body: { login_id: 'ADMIN@EXAMPLE.COM', password },
    });
    assert.equal(result.status, 200);
    const session = authSessionSchema.parse(result.data);
    const cookie = result.headers
      .getSetCookie()
      .find((s) => s.startsWith('pb_session='))
      .split(';')[0];
    return { ...session, cookie };
  };
  const body = { login_id: 'admin@example.com', password: initial };
  assert.equal(
    (
      await request('/v2/auth/login', {
        method: 'POST',
        body,
        requestOrigin: 'https://untrusted.example',
      })
    ).status,
    403,
  );
  const first = await login();
  const second = await login();
  assert.equal(first.user.must_change_password, true);
  const [[duration]] = await db.query(
    'SELECT TIMESTAMPDIFF(SECOND,created_at,expires_at) AS seconds FROM login_session LIMIT 1',
  );
  assert.equal(duration.seconds, 43200);
  const changed = { current_password: initial, new_password: 'Changed2!' };
  assert.equal(
    (
      await request('/v2/auth/password', {
        method: 'POST',
        body: changed,
        cookie: second.cookie,
        csrf: first.csrf_token,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request('/v2/auth/password', {
        method: 'POST',
        body: { ...changed, new_password: 'weak' },
        cookie: second.cookie,
        csrf: second.csrf_token,
      })
    ).data.code,
    'PASSWORD_POLICY',
  );
  assert.equal(
    (
      await request('/v2/auth/password', {
        method: 'POST',
        body: { ...changed, current_password: 'Wrong1!' },
        cookie: second.cookie,
        csrf: second.csrf_token,
      })
    ).data.code,
    'INVALID_CREDENTIALS',
  );
  assert.equal(
    (
      await request('/v2/auth/password', {
        method: 'POST',
        body: { ...changed, new_password: initial },
        cookie: second.cookie,
        csrf: second.csrf_token,
      })
    ).data.code,
    'PASSWORD_REUSED',
  );
  const [[before]] = await db.query(
    'SELECT expires_at FROM login_session WHERE revoked_at IS NULL ORDER BY created_at DESC LIMIT 1',
  );
  const submissions = await Promise.all(
    [0, 1].map(() =>
      request('/v2/auth/password', {
        method: 'POST',
        body: changed,
        cookie: second.cookie,
        csrf: second.csrf_token,
      }),
    ),
  );
  assert.deepEqual(submissions.map((r) => r.status).sort(), [204, 401]);
  assert.equal(
    (await request('/v2/auth/me', { cookie: first.cookie })).status,
    401,
  );
  const me = await request('/v2/auth/me', { cookie: second.cookie });
  assert.equal(me.status, 200);
  assert.equal(
    authSessionSchema.parse(me.data).user.must_change_password,
    false,
  );
  const [[after]] = await db.query(
    'SELECT expires_at FROM login_session WHERE revoked_at IS NULL',
  );
  assert.equal(after.expires_at, before.expires_at);
  assert.equal(
    (await request('/v2/auth/login', { method: 'POST', body })).data.code,
    'INVALID_CREDENTIALS',
  );
  const third = await login(changed.new_password);
  await db.execute('UPDATE app_user SET is_active=0 WHERE id=?', [id]);
  assert.equal(
    (await request('/v2/auth/me', { cookie: third.cookie })).status,
    401,
  );
  assert.equal(
    (
      await request('/v2/auth/login', {
        method: 'POST',
        body: { ...body, password: changed.new_password },
      })
    ).data.code,
    'INVALID_CREDENTIALS',
  );
  await db.execute('UPDATE app_user SET is_active=1 WHERE id=?', [id]);
  assert.equal(
    (
      await request('/v2/auth/logout', {
        method: 'POST',
        cookie: third.cookie,
        csrf: third.csrf_token,
      })
    ).status,
    204,
  );
  assert.equal(
    (await request('/v2/auth/me', { cookie: third.cookie })).status,
    401,
  );
  await db.query(
    'UPDATE login_session SET expires_at=TIMESTAMPADD(SECOND,-1,UTC_TIMESTAMP(3))',
  );
  assert.equal(
    (await request('/v2/auth/me', { cookie: second.cookie })).status,
    401,
  );
  for (let i = 0; i < 12; i++) {
    const result = await request('/v2/auth/login', {
      method: 'POST',
      body: { login_id: 'unknown@example.com', password: 'Wrong1!' },
    });
    if (i >= 10) {
      assert.equal(result.status, 429);
      assert.equal(result.data.code, 'RATE_LIMITED');
      assert.ok(result.headers.get('Retry-After'));
    }
  }
  console.log(
    'PASS: Identity v2 real HTTP/MySQL flow (' +
      image +
      '), schema constraints, concurrent password change, session expiry/revocation, Origin/CSRF and rate limits.',
  );
  // User administration against real HTTP and a disposable database.
  await db.execute(
    'UPDATE app_user SET password_hash=?,must_change_password=0,is_active=1 WHERE id=?',
    [await hashPassword(initial), id],
  );
  await db.query('DELETE FROM auth_rate_buckets');
  const admin = await login();
  const adminOptions = {
    method: 'POST',
    cookie: admin.cookie,
    csrf: admin.csrf_token,
  };
  const employeeInput = {
    name: '테스트 직원',
    login_id: 'employee@example.com',
    role: 'STAFF',
    department_key: 'service',
  };
  assert.equal((await request('/v2/users')).status, 401);
  assert.equal(
    (await request('/v2/users', { ...adminOptions, body: employeeInput }))
      .status,
    400,
  );
  assert.equal(
    (
      await request('/v2/users', {
        ...adminOptions,
        csrf: 'wrong',
        key: randomUUID(),
        body: employeeInput,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request('/v2/users', {
        ...adminOptions,
        key: randomUUID(),
        body: { ...employeeInput, role: 'ADMIN' },
      })
    ).status,
    400,
  );
  const createKey = randomUUID();
  const creations = await Promise.all(
    [1, 2].map(() =>
      request('/v2/users', {
        ...adminOptions,
        key: createKey,
        body: employeeInput,
      }),
    ),
  );
  assert.deepEqual(
    creations.map((r) => r.status),
    [201, 201],
  );
  const created = creations.find(
    (r) => r.data.temporary_password !== null,
  ).data;
  assert.equal(
    creations.filter((r) => r.data.temporary_password === null).length,
    1,
  );
  assert.equal(created.temporary_password.length, 12);
  assert.equal(created.user.must_change_password, true);
  assert.equal(
    (
      await request('/v2/users', {
        ...adminOptions,
        key: createKey,
        body: { ...employeeInput, name: '다른 이름' },
      })
    ).data.code,
    'IDEMPOTENCY_CONFLICT',
  );
  assert.equal(
    (
      await request('/v2/users', {
        ...adminOptions,
        key: randomUUID(),
        body: employeeInput,
      })
    ).data.code,
    'LOGIN_ID_TAKEN',
  );
  const employeeLogin = await request('/v2/auth/login', {
    method: 'POST',
    body: {
      login_id: employeeInput.login_id,
      password: created.temporary_password,
    },
  });
  assert.equal(employeeLogin.status, 200);
  const employeeCookie = employeeLogin.headers
    .getSetCookie()
    .find((s) => s.startsWith('pb_session='))
    .split(';')[0];
  assert.equal(
    (await request('/v2/users', { cookie: employeeCookie })).data.code,
    'PASSWORD_CHANGE_REQUIRED',
  );
  assert.equal(
    (
      await request('/v2/auth/password', {
        method: 'POST',
        cookie: employeeCookie,
        csrf: employeeLogin.data.csrf_token,
        body: {
          current_password: created.temporary_password,
          new_password: 'EmployeeChanged2!',
        },
      })
    ).status,
    204,
  );
  assert.equal(
    (await request('/v2/users', { cookie: employeeCookie })).status,
    403,
  );
  assert.equal(
    (
      await request('/v2/users', {
        method: 'POST',
        cookie: employeeCookie,
        csrf: employeeLogin.data.csrf_token,
        key: randomUUID(),
        body: { ...employeeInput, login_id: 'forbidden@example.com' },
      })
    ).status,
    403,
  );
  const own = { cookie: employeeCookie, csrf: employeeLogin.data.csrf_token };
  const profile = '/v2/me/profile';
  const preferences = '/v2/me/notification-preferences';
  const choices = { comments: false, review: true, summary: true };
  assert.equal(
    (await request(profile, own)).data.display_name,
    employeeInput.name,
  );
  assert.equal(
    (
      await request(profile, {
        ...own,
        method: 'PATCH',
        csrf: 'wrong',
        body: { intro: 'blocked' },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request(profile, {
        ...own,
        method: 'PATCH',
        body: {
          display_name: '표시 이름',
          contact_email: 'contact@example.com',
        },
      })
    ).status,
    200,
  );
  const edited = await request(profile, {
    ...own,
    method: 'PATCH',
    body: { intro: '소개' },
  });
  assert.equal(edited.data.display_name, '표시 이름');
  assert.equal(edited.data.contact_email, 'contact@example.com');
  assert.equal((await request(profile, own)).data.intro, '소개');
  assert.equal(
    (await request('/v2/auth/me', own)).data.user.name,
    employeeInput.name,
  );
  assert.equal(
    (await request(profile, { cookie: admin.cookie })).data.contact_email,
    null,
  );
  assert.equal(
    (
      await request(preferences, {
        ...own,
        method: 'PUT',
        body: choices,
        csrf: 'wrong',
      })
    ).status,
    403,
  );
  assert.equal(
    (await request(preferences, { ...own, method: 'PUT', body: choices }))
      .status,
    200,
  );
  assert.deepEqual((await request(preferences, own)).data, choices);
  assert.deepEqual(
    (await request(preferences, { cookie: admin.cookie })).data,
    { comments: true, review: true, summary: false },
  );
  const resetKey = randomUUID();
  const resetPath = '/v2/users/' + created.user.id + '/password-reset';
  const reset = () => request(resetPath, { ...adminOptions, key: resetKey });
  const accountState = async () =>
    (
      await db.execute(
        'SELECT password_hash,version,must_change_password FROM app_user WHERE id=?',
        [created.user.id],
      )
    )[0][0];
  const original = await accountState();
  // Only the disposable database has this trigger.
  await db.query(
    "CREATE TRIGGER reject_reset BEFORE INSERT ON password_reset_events FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test rollback'",
  );
  try {
    assert.equal((await reset()).status, 503);
    const unchanged = await accountState();
    assert.ok(unchanged.password_hash === original.password_hash);
    assert.equal(unchanged.version, original.version);
    assert.equal(unchanged.must_change_password, 0);
    assert.equal((await request('/v2/auth/me', own)).status, 200);
    assert.equal(
      (
        await db.execute(
          'SELECT 1 FROM idempotency_record WHERE idempotency_key=?',
          [resetKey],
        )
      )[0].length,
      0,
    );
  } finally {
    await db.query('DROP TRIGGER reject_reset');
  }
  const resets = await Promise.all([1, 2].map(reset));
  assert.deepEqual(
    resets.map((r) => r.status),
    [200, 200],
  );
  const [events] = await db.query('SELECT * FROM password_reset_events');
  assert.equal(events.length, 1);
  assert.deepEqual(Object.keys(events[0]).sort(), [
    'created_at',
    'id',
    'reset_by',
    'target_user_id',
  ]);
  assert.equal(events[0].target_user_id, created.user.id);
  assert.equal(events[0].reset_by, id);
  assert.ok(events[0].created_at);
  assert.equal(
    (
      await request(profile, {
        ...own,
        method: 'PATCH',
        body: { intro: 'blocked' },
      })
    ).status,
    401,
  );
  assert.equal(
    (await request(preferences, { ...own, method: 'PUT', body: choices }))
      .status,
    401,
  );
  console.log(
    'PASS: settings isolation, reset rollback and single minimal event on concurrent retry.',
  );
  const resetPassword = resets.find((r) => r.data.temporary_password !== null)
    .data.temporary_password;
  assert.equal(
    resets.filter((r) => r.data.temporary_password === null).length,
    1,
  );
  assert.equal(
    (await request('/v2/auth/me', { cookie: employeeCookie })).status,
    401,
  );
  assert.equal(
    (
      await request('/v2/auth/login', {
        method: 'POST',
        body: {
          login_id: employeeInput.login_id,
          password: 'EmployeeChanged2!',
        },
      })
    ).status,
    401,
  );
  const resetLogin = await request('/v2/auth/login', {
    method: 'POST',
    body: { login_id: employeeInput.login_id, password: resetPassword },
  });
  assert.equal(resetLogin.status, 200);
  assert.equal(resetLogin.data.user.must_change_password, true);
  const [[employeeRow]] = await db.execute(
    'SELECT * FROM app_user WHERE id=?',
    [created.user.id],
  );
  assert.equal(employeeRow.version, 3);
  const [records] = await db.query('SELECT * FROM idempotency_record');
  assert.equal(records.length, 2);
  for (const secret of [created.temporary_password, resetPassword]) {
    assert.equal(JSON.stringify(records).includes(secret), false);
    assert.equal(JSON.stringify(employeeRow).includes(secret), false);
  }
  const listed = await request('/v2/users?role=STAFF&q=employee&limit=1', {
    cookie: admin.cookie,
  });
  assert.equal(listed.data.items[0].id, created.user.id);
  assert.equal(
    (await request('/v2/users?cursor=bad', { cookie: admin.cookie })).data.code,
    'INVALID_CURSOR',
  );
  const pageOne = await request('/v2/users?limit=1', { cookie: admin.cookie });
  const pageTwo = await request(
    '/v2/users?limit=1&cursor=' + pageOne.data.next_cursor,
    { cookie: admin.cookie },
  );
  assert.notEqual(pageOne.data.items[0].id, pageTwo.data.items[0].id);
  console.log(
    'PASS: administrator create/reset, concurrent idempotency/replay/conflict, policy/CSRF, employee login, session revocation, pagination and no persisted plaintext.',
  );
  const employeePath = '/v2/users/' + created.user.id;
  const patch = (body, overrides = {}) =>
    request(employeePath, {
      ...adminOptions,
      method: 'PATCH',
      body,
      ...overrides,
    });
  assert.equal(
    (await patch({ name: '수정 직원', version: 3 }, { csrf: 'wrong' })).status,
    403,
  );
  assert.equal((await patch({ role: 'LEAD', version: 3 })).status, 400);
  assert.equal(
    (await patch({ name: '수정 직원', version: 3 })).data.name,
    '수정 직원',
  );
  assert.equal(
    (await patch({ name: '오래된 수정', version: 3 })).data.code,
    'VERSION_CONFLICT',
  );
  const edits = await Promise.all(
    ['동시 이름 A', '동시 이름 B'].map((name) => patch({ name, version: 4 })),
  );
  assert.deepEqual(edits.map((r) => r.status).sort(), [200, 409]);
  const resetCookie = resetLogin.headers
    .getSetCookie()
    .find((s) => s.startsWith('pb_session='))
    .split(';')[0];
  const disabled = (await patch({ is_active: false, version: 5 })).data;
  assert.equal(disabled.is_active, false);
  assert.ok(
    Math.abs(
      Date.parse(disabled.deletion_due_at) - Date.now() - 30 * 86400000,
    ) < 60000,
  );
  assert.equal(
    (await request('/v2/auth/me', { cookie: resetCookie })).status,
    401,
  );
  assert.equal(
    (
      await request('/v2/auth/login', {
        method: 'POST',
        body: { login_id: employeeInput.login_id, password: resetPassword },
      })
    ).status,
    401,
  );
  const enabled = (await patch({ is_active: true, version: 6 })).data;
  assert.equal(enabled.is_active, true);
  assert.equal(enabled.deletion_due_at, null);
  assert.equal(
    (await request('/v2/auth/me', { cookie: resetCookie })).status,
    401,
  );
  assert.equal(
    (
      await request('/v2/auth/login', {
        method: 'POST',
        body: { login_id: employeeInput.login_id, password: resetPassword },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request('/v2/users/' + id, {
        ...adminOptions,
        method: 'PATCH',
        body: { is_active: false, version: admin.user.version },
      })
    ).data.code,
    'OWNER_ACCOUNT',
  );
  console.log(
    'PASS: employee edit, concurrent version conflict, deactivation/session revocation/login rejection, reactivation and owner protection.',
  );
  const remove = (version, email = employeeInput.login_id, options = {}) =>
    request(employeePath, {
      ...adminOptions,
      method: 'DELETE',
      body: { version, confirm_login_id: email },
      ...options,
    });
  assert.equal((await remove(7)).data.code, 'ACCOUNT_ACTIVE');
  const again = (await patch({ is_active: false, version: 7 })).data;
  assert.equal(
    (await patch({ name: '기한 유지', version: 8 })).data.deletion_due_at,
    again.deletion_due_at,
  );
  assert.equal((await remove(8)).data.code, 'VERSION_CONFLICT');
  assert.equal(
    (await remove(9, 'other@example.com')).data.code,
    'CONFIRMATION_MISMATCH',
  );
  assert.equal((await remove(9, undefined, { csrf: 'wrong' })).status, 403);
  assert.equal((await remove(9)).status, 204);
  assert.equal((await remove(9)).status, 404);
  assert.equal((await patch({ is_active: true, version: 10 })).status, 404);
  const [retired] = await db.execute(
    'SELECT name,login_id,password_hash,deleted_by FROM app_user WHERE id=?',
    [created.user.id],
  );
  assert.equal(retired[0].deleted_by, id);
  assert.equal(retired[0].name, '퇴사한 사용자');
  assert.equal(retired[0].password_hash, '');
  assert.notEqual(retired[0].login_id, employeeInput.login_id);
  for (const table of [
    'user_profile',
    'notification_preference',
    'login_session',
  ]) {
    const [left] = await db.execute(
      `SELECT user_id FROM ${table} WHERE user_id=?`,
      [created.user.id],
    );
    assert.equal(left.length, 0);
  }
  const [audit] = await db.execute(
    'SELECT target_user_id FROM password_reset_events WHERE target_user_id=?',
    [created.user.id],
  );
  assert.ok(audit.length);
  const replacement = await request('/v2/users', {
    ...adminOptions,
    key: randomUUID(),
    body: employeeInput,
  });
  assert.equal(replacement.status, 201);
  const replacementId = replacement.data.user.id;
  assert.notEqual(replacementId, created.user.id);
  const worker = new AccountRetirement({
    db,
    transaction: async (action) => {
      await db.beginTransaction();
      try {
        const result = await action(db);
        await db.commit();
        return result;
      } catch (error) {
        await db.rollback();
        throw error;
      }
    },
  });
  await db.execute(
    'UPDATE app_user SET is_active=0,deletion_due_at=TIMESTAMPADD(DAY,1,UTC_TIMESTAMP(3)) WHERE id=?',
    [replacementId],
  );
  await worker.sweep();
  const [future] = await db.execute(
    'SELECT deleted_at FROM app_user WHERE id=?',
    [replacementId],
  );
  assert.equal(future[0].deleted_at, null);
  await db.execute(
    'UPDATE app_user SET deletion_due_at=UTC_TIMESTAMP(3) WHERE id=?',
    [replacementId],
  );
  await worker.sweep();
  await worker.sweep();
  const [expired] = await db.execute(
    'SELECT deleted_by,deleted_at,version FROM app_user WHERE id=?',
    [replacementId],
  );
  assert.ok(expired[0].deleted_at);
  assert.equal(expired[0].deleted_by, null);
  assert.equal(expired[0].version, 2);
  assert.equal(
    (await request('/v2/users?is_active=false', { cookie: admin.cookie })).data
      .items.length,
    0,
  );
  if (browserModule) {
    await db.execute(
      'UPDATE app_user SET password_hash=?,must_change_password=1 WHERE id=?',
      [await hashPassword(initial), id],
    );
    await db.query('DELETE FROM auth_rate_buckets');
    const webRoot = new URL('../../papers_web/', import.meta.url);
    const webRequire = createRequire(new URL('package.json', webRoot));
    web = spawn(
      process.execPath,
      [
        webRequire.resolve('next/dist/bin/next'),
        'dev',
        '--hostname',
        '127.0.0.1',
        '--port',
        String(webPort),
      ],
      {
        cwd: webRoot,
        env: {
          ...process.env,
          NODE_ENV: 'development',
          NEXT_PUBLIC_IDENTITY_API_MODE: 'v2',
          NEXT_PUBLIC_IDENTITY_API_URL: base,
        },
        stdio: 'ignore',
      },
    );
    await waitFor('Papers web', async () => {
      if (web.exitCode !== null)
        throw new Error(
          `Papers web exited (${web.exitCode}); check for an existing Next dev lock.`,
        );
      try {
        return (
          await fetch(origin + '/login', {
            signal: AbortSignal.timeout(10_000),
          })
        ).ok;
      } catch {
        return false;
      }
    });
    const { chromium } = await import(pathToFileURL(browserModule).href);
    browser = await chromium.launch({
      headless: true,
      ...(process.env.AUTH_TEST_BROWSER_CHANNEL
        ? { channel: process.env.AUTH_TEST_BROWSER_CHANNEL }
        : {}),
    });
    const context = await browser.newContext({
      viewport: { width: 1600, height: 1000 },
    });
    const page = await context.newPage();
    const runtimeErrors = [];
    page.on('pageerror', (error) => {
      runtimeErrors.push(error.message);
      console.error('Browser runtime error:', error.message);
    });
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForURL('**/login');
    await page.locator('input[name=email]').fill('admin@example.com');
    await page.locator('input[name=password]').fill('Wrong1!');
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await page
      .getByRole('alert')
      .filter({ hasText: '아이디 또는 비밀번호' })
      .waitFor();
    await page.locator('input[name=password]').fill(initial);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await page.waitForURL('**/change-password');
    console.log('Browser: login and temporary-password routing passed.');
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForURL('**/change-password');
    await page.locator('[name=current_password]').fill(initial);
    await page.locator('[name=new_password]').fill('Browser2!');
    await page.locator('[name=confirmation]').fill('Browser2!');
    await page
      .getByRole('button', { name: '비밀번호 저장', exact: true })
      .click();
    await page.waitForURL(origin + '/');
    console.log('Browser: password changed and returned home.');
    await page.getByRole('button', { name: '내 계정 메뉴' }).waitFor();
    assert.equal(
      await page.getByRole('button', { name: /부서·역할 전환/ }).count(),
      0,
    );
    await page.reload();
    assert.deepEqual(runtimeErrors, []);
    await page.goto(origin + '/admin/users', { waitUntil: 'domcontentloaded' });
    await page
      .getByRole('heading', { name: '직원 관리', exact: true })
      .waitFor();
    await page.getByRole('button', { name: '계정 생성', exact: true }).click();
    assert.equal(
      await page
        .getByRole('dialog')
        .locator('fieldset')
        .evaluate((element) => getComputedStyle(element).borderTopWidth),
      '0px',
    );
    await page.getByLabel('이름', { exact: true }).fill('브라우저 직원');
    await page.getByLabel('로그인 이메일').fill('browser-staff@example.com');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '계정 생성', exact: true })
      .click();
    await page
      .getByRole('heading', { name: '브라우저 직원님의 임시 비밀번호' })
      .waitFor();
    const browserPassword = await page
      .getByRole('dialog')
      .locator('code')
      .textContent();
    assert.equal(browserPassword.length, 12);
    await page.getByRole('button', { name: '확인했어요' }).click();
    await page.reload();
    const employeeRow = page
      .getByRole('row')
      .filter({ hasText: 'browser-staff@example.com' });
    await employeeRow.waitFor();
    const staffContext = await browser.newContext();
    const staffPage = await staffContext.newPage();
    await staffPage.goto(origin + '/login');
    await staffPage
      .locator('input[name=email]')
      .fill('browser-staff@example.com');
    await staffPage.locator('input[name=password]').fill(browserPassword);
    await staffPage
      .getByRole('button', { name: '로그인', exact: true })
      .click();
    await staffPage.waitForURL('**/change-password');
    await employeeRow.getByRole('button', { name: '비밀번호 초기화' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '초기화', exact: true })
      .click();
    await page
      .getByRole('heading', { name: '브라우저 직원님의 임시 비밀번호' })
      .waitFor();
    const browserReset = await page
      .getByRole('dialog')
      .locator('code')
      .textContent();
    assert.notEqual(browserReset, browserPassword);
    await page.getByRole('button', { name: '확인했어요' }).click();
    await staffPage.reload();
    await staffPage.waitForURL('**/login');
    await staffPage
      .locator('input[name=email]')
      .fill('browser-staff@example.com');
    await staffPage.locator('input[name=password]').fill(browserReset);
    await staffPage
      .getByRole('button', { name: '로그인', exact: true })
      .click();
    await staffPage.waitForURL('**/change-password');
    // Lose a successful reset response; retry must not reset again or reveal the password.
    let lostResponsePassword;
    let resetRequests = 0;
    const resetUrl = '**/v2/users/*/password-reset';
    await page.route(resetUrl, async (route) => {
      resetRequests++;
      if (resetRequests === 1) {
        const response = await route.fetch();
        assert.equal(response.status(), 200);
        lostResponsePassword = (await response.json()).temporary_password;
        await route.abort('failed');
      } else await route.continue();
    });
    await employeeRow.getByRole('button', { name: '비밀번호 초기화' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '초기화', exact: true })
      .click();
    await page.getByRole('dialog').getByRole('alert').waitFor();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '초기화', exact: true })
      .click();
    await page.getByText('이미 처리된 요청입니다.', { exact: false }).waitFor();
    assert.equal(await page.getByRole('dialog').locator('code').count(), 0);
    const recoveredLogin = await request('/v2/auth/login', {
      method: 'POST',
      body: {
        login_id: 'browser-staff@example.com',
        password: lostResponsePassword,
      },
    });
    assert.equal(recoveredLogin.status, 200);
    assert.equal(resetRequests, 2);
    await page.getByRole('button', { name: '확인했어요' }).click();
    await page.unroute(resetUrl);
    await employeeRow
      .getByRole('button', { name: '계정 수정', exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByLabel('이름', { exact: true })
      .fill('브라우저 수정 직원');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '저장', exact: true })
      .click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.reload();
    await employeeRow
      .getByText('브라우저 수정 직원', { exact: true })
      .waitFor();
    await staffPage.reload();
    await staffPage.waitForURL('**/login');
    await staffPage
      .locator('input[name=email]')
      .fill('browser-staff@example.com');
    await staffPage.locator('input[name=password]').fill(lostResponsePassword);
    await staffPage
      .getByRole('button', { name: '로그인', exact: true })
      .click();
    await staffPage.waitForURL('**/change-password');
    await employeeRow
      .getByRole('button', { name: '비활성화', exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '비활성화 저장', exact: true })
      .click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await employeeRow.getByText('비활성', { exact: true }).waitFor();
    await employeeRow.getByRole('button', { name: '계정 삭제' }).click();
    const warning = page.getByRole('dialog');
    await warning.getByText('복구할 수 없습니다', { exact: false }).waitFor();
    const confirm = warning.getByRole('button', { name: '영구 삭제' });
    assert.equal(await confirm.isDisabled(), true);
    await warning.getByRole('textbox').fill('other@example.com');
    assert.equal(await confirm.isDisabled(), true);
    await warning.getByRole('textbox').fill('browser-staff@example.com');
    assert.equal(await confirm.isEnabled(), true);
    await warning.getByRole('button', { name: '취소' }).click();
    await warning.waitFor({ state: 'hidden' });
    await staffPage.reload();
    await staffPage.waitForURL('**/login');
    await staffPage
      .locator('input[name=email]')
      .fill('browser-staff@example.com');
    await staffPage.locator('input[name=password]').fill(lostResponsePassword);
    await staffPage
      .getByRole('button', { name: '로그인', exact: true })
      .click();
    await staffPage
      .getByRole('alert')
      .filter({ hasText: '아이디 또는 비밀번호' })
      .waitFor();
    await employeeRow
      .getByRole('button', { name: '다시 활성화', exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '저장', exact: true })
      .click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await employeeRow.getByText('활성', { exact: true }).waitFor();
    console.log(
      'PASS: browser fieldset border removed, employee rename/reload, deactivation/login rejection and reactivation.',
    );
    await employeeRow
      .getByRole('button', { name: '비활성화', exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '비활성화 저장' })
      .click();
    await employeeRow.getByRole('button', { name: '계정 삭제' }).click();
    await warning.getByRole('textbox').fill('browser-staff@example.com');
    await confirm.click();
    await warning.waitFor({ state: 'hidden' });
    await employeeRow.waitFor({ state: 'detached' });
    await page.reload();
    await page
      .getByRole('heading', { name: '직원 관리', exact: true })
      .waitFor();
    assert.equal(await employeeRow.count(), 0);
    await staffContext.close();
    console.log(
      'PASS: browser employee creation, list reload, temporary login, reset and revoked-session redirect.',
    );
    await page.getByRole('button', { name: '내 계정 메뉴' }).click();
    await page
      .getByRole('menuitem', { name: '비밀번호 변경', exact: true })
      .click();
    await page.waitForURL('**/change-password');
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      ),
      false,
    );
    await page.getByRole('button', { name: '로그아웃', exact: true }).click();
    await page.waitForURL('**/login');
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForURL('**/login');
    assert.deepEqual(runtimeErrors, []);
    console.log(
      'PASS: real browser login errors, forced password redirect, password change, session reload, server role, mobile width and logout.',
    );
  }
} finally {
  if (browser) await browser.close();
  if (web && web.exitCode === null) {
    const stopped = new Promise((resolve) => web.once('exit', resolve));
    web.kill('SIGTERM');
    await stopped;
  }
  if (server && server.exitCode === null) {
    const stopped = new Promise((resolve) => server.once('exit', resolve));
    server.kill('SIGTERM');
    await stopped;
  }
  if (db) await db.end();
  if (started) await exec('docker', ['stop', container]);
}
