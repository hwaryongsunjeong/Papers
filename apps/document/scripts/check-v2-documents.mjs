// Disposable local integration environment. Never reads .env or uses an existing DB.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:net';
import { pathToFileURL } from 'node:url';
import {
  authSessionSchema,
  authErrorSchema,
  documentSchema,
  documentsResponseSchema,
} from '@papers/schemas';
import { hashPassword } from '../../identity/dist/auth.js';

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
const container = 'papers-document-test-' + randomBytes(5).toString('hex');
const dbPassword = randomBytes(24).toString('hex');
const browserModule = process.env.DOCUMENT_TEST_PLAYWRIGHT_MODULE;
const webPort = browserModule ? await freePort() : 3960;
const origin = 'http://127.0.0.1:' + webPort;
const image = process.env.AUTH_TEST_MYSQL_IMAGE ?? 'mysql:8.4';
let web,
  browser,
  documentServer,
  server,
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
    await readdir(new URL('../../identity/migrations-v2/', import.meta.url))
  )
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    const sql = await readFile(
      new URL('../../identity/migrations-v2/' + name, import.meta.url),
      'utf8',
    );
    for (const statement of sql
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean))
      await db.query(statement);
  }
  await db.query('CREATE DATABASE document_test');
  await db.query('USE document_test');
  const migration = await readFile(
    new URL('../migrations-v2/001_documents.sql', import.meta.url),
    'utf8',
  );
  for (const statement of migration
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean))
    await db.query(statement);
  const password = 'Integration1!';
  const hash = await hashPassword(password);
  const users = {};
  for (const [name, role, dept] of [
    ['admin', 'ADMIN', null],
    ['staff', 'STAFF', 'service'],
    ['lead', 'LEAD', 'service'],
    ['lab', 'STAFF', 'lab'],
  ]) {
    users[name] = randomUUID();
    await db.execute(
      'INSERT INTO identity_auth_test.app_user (id,name,login_id,role,dept_key,password_hash,must_change_password) VALUES (?,?,?,?,?,?,0)',
      [users[name], name, name + '@example.com', role, dept, hash],
    );
  }
  const identityPort = await freePort(),
    internalPort = await freePort(),
    documentPort = await freePort();
  const identityBase = 'http://127.0.0.1:' + identityPort;
  const documentBase = 'http://127.0.0.1:' + documentPort;
  server = spawn(process.execPath, ['dist/main.js'], {
    cwd: new URL('../../identity/', import.meta.url),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      IDENTITY_API_MODE: 'v2',
      IDENTITY_IDEMPOTENCY_HMAC_KEY: randomBytes(32).toString('hex'),
      IDENTITY_INTERNAL_DEV_MODE: 'loopback',
      IDENTITY_INTERNAL_DEV_PORT: String(internalPort),
      WEB_ORIGIN: origin,
      HOST: '127.0.0.1',
      PORT: String(identityPort),
      IDENTITY_DB_HOST: '127.0.0.1',
      IDENTITY_DB_PORT: String(dbPort),
      IDENTITY_DB_USER: 'root',
      IDENTITY_DB_PASSWORD: dbPassword,
      IDENTITY_DB_NAME: 'identity_auth_test',
    },
    stdio: 'ignore',
  });
  documentServer = spawn(process.execPath, ['dist/main.js'], {
    cwd: new URL('../', import.meta.url),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DOCUMENT_API_MODE: 'v2',
      IDENTITY_URL: identityBase,
      IDENTITY_INTERNAL_URL: 'http://127.0.0.1:' + internalPort,
      WEB_ORIGIN: origin,
      HOST: '127.0.0.1',
      PORT: String(documentPort),
      DOCUMENT_DB_HOST: '127.0.0.1',
      DOCUMENT_DB_PORT: String(dbPort),
      DOCUMENT_DB_USER: 'root',
      DOCUMENT_DB_PASSWORD: dbPassword,
      DOCUMENT_DB_NAME: 'document_test',
    },
    stdio: 'ignore',
  });
  for (const [label, url] of [
    ['Identity', identityBase + '/v2/auth/me'],
    ['Document', documentBase + '/v2/documents'],
  ])
    await waitFor(
      label,
      async () => {
        try {
          return (await fetch(url)).status === 401;
        } catch {
          return false;
        }
      },
      30000,
    );
  const sessions = {};
  for (const name of Object.keys(users)) {
    const response = await fetch(identityBase + '/v2/auth/login', {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ login_id: name + '@example.com', password }),
    });
    assert.equal(response.status, 200);
    sessions[name] = {
      ...authSessionSchema.parse(await response.json()),
      cookie: response.headers
        .getSetCookie()
        .find((c) => c.startsWith('pb_session='))
        .split(';')[0],
    };
  }
  async function request(name, path = '', method = 'GET', body, csrf = true) {
    const session = sessions[name];
    const response = await fetch(documentBase + '/v2/documents' + path, {
      method,
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        ...(session
          ? {
              Cookie: session.cookie,
              ...(csrf ? { 'X-CSRF-Token': session.csrf_token } : {}),
            }
          : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    const data = await response.json();
    if (!response.ok) authErrorSchema.parse(data);
    return { status: response.status, data };
  }
  assert.equal(
    (await fetch(identityBase + '/internal/v2/users?ids=' + users.staff))
      .status,
    404,
  );
  assert.equal((await request('anonymous')).status, 401);
  assert.equal(
    (await request('admin', '', 'POST', { title: 'forbidden' })).status,
    403,
  );
  assert.equal(
    (await request('staff', '', 'POST', { title: 'csrf' }, false)).status,
    403,
  );
  assert.equal(
    (
      await request('staff', '', 'POST', {
        title: 'spoof',
        department_key: 'lab',
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request('staff', '', 'POST', {
        title: 'invalid reviewer',
        reviewer_id: users.staff,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request('staff', '', 'POST', {
        title: 'cross dept',
        cc_ids: [users.lab],
      })
    ).status,
    400,
  );
  const body = [
    {
      type: 'heading',
      props: { level: 1 },
      content: [{ type: 'text', text: '회의', styles: {} }],
    },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: '검색본문 needle', styles: {} }],
    },
  ];
  const created = await request('staff', '', 'POST', {
    title: '문서 통합 검증',
    body,
    reviewer_id: users.lead,
    cc_ids: [users.staff],
    priority: 'high',
  });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const doc = documentSchema.parse(created.data);
  assert.equal(doc.department_key, 'service');
  assert.equal(doc.author.id, users.staff);
  assert.deepEqual(doc.body, body);
  assert.equal(doc.reviewer.id, users.lead);
  assert.equal((await request('lab', '/' + doc.id)).status, 404);
  assert.equal((await request('admin', '/' + doc.id)).status, 404);
  assert.equal(
    documentsResponseSchema.parse((await request('staff', '?q=needle')).data)
      .items.length,
    1,
  );
  assert.equal((await request('lab')).data.items.length, 0);
  const updates = await Promise.all([
    request('staff', '/' + doc.id, 'PATCH', { title: '수정 A', version: 1 }),
    request('lead', '/' + doc.id, 'PATCH', { title: '수정 B', version: 1 }),
  ]);
  assert.deepEqual(updates.map((r) => r.status).sort(), [200, 409]);
  assert.equal(
    updates.find((r) => r.status === 409).data.code,
    'VERSION_CONFLICT',
  );
  const cleared = await request('staff', '/' + doc.id, 'PATCH', {
    reviewer_id: null,
    cc_ids: [],
    priority: null,
    version: 2,
  });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.data.reviewer, null);
  assert.deepEqual(cleared.data.cc, []);
  const [events] = await db.query(
    'SELECT payload FROM document_outbox WHERE aggregate_id=?',
    [doc.id],
  );
  assert.equal(events.length, 3);
  await db.execute("UPDATE document SET status='confirmed' WHERE id=?", [
    doc.id,
  ]);
  assert.equal((await request('admin', '/' + doc.id)).status, 200);
  assert.equal(
    (
      await request('admin', '/' + doc.id, 'PATCH', {
        title: 'blocked',
        version: 3,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request('staff', '/' + doc.id, 'PATCH', {
        title: 'locked',
        version: 3,
      })
    ).data.code,
    'DOCUMENT_LOCKED',
  );
  for (let i = 0; i < 4; i++)
    assert.equal(
      (
        await request('staff', '', 'POST', {
          title: 'Page ' + i,
          priority: i % 2 ? 'high' : 'low',
        })
      ).status,
      201,
    );
  for (const sort of ['updated_at:desc', 'title:asc', 'priority:desc']) {
    const ids = [];
    let cursor = null;
    do {
      const page = await request(
        'staff',
        '?limit=2&sort=' +
          sort +
          (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''),
      );
      assert.equal(page.status, 200, JSON.stringify(page.data));
      ids.push(...page.data.items.map((d) => d.id));
      cursor = page.data.next_cursor;
    } while (cursor);
    assert.equal(ids.length, 5);
    assert.equal(new Set(ids).size, 5);
  }
  assert.equal((await request('staff', '?cursor=invalid')).status, 400);
  if (browserModule) {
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
          NEXT_PUBLIC_IDENTITY_API_URL: identityBase,
          NEXT_PUBLIC_DOCUMENT_API_URL: documentBase,
        },
        stdio: 'ignore',
      },
    );
    await waitFor(
      'Web',
      async () => {
        try {
          return (await fetch(origin + '/login')).status === 200;
        } catch {
          return false;
        }
      },
      90000,
    );
    const { chromium } = await import(pathToFileURL(browserModule).href);
    browser = await chromium.launch({ headless: true, channel: 'chrome' });
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(origin + '/login');
    await page.locator('[name=email]').fill('staff@example.com');
    await page.locator('[name=password]').fill(password);
    await page.getByRole('button', { name: '로그인', exact: true }).click();
    await page.waitForURL((url) => !url.pathname.includes('login'));
    await page.goto(origin + '/departments/service/board');
    await page.getByRole('button', { name: '새 문서', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByLabel('문서 제목')
      .fill('브라우저 문서');
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '문서 만들기', exact: true })
      .click();
    await page.waitForURL('**/documents/*');
    const documentUrl = page.url();
    await page.getByRole('button', { name: '수정', exact: true }).click();
    await page
      .getByLabel('문서 제목', { exact: true })
      .fill('브라우저 수정 문서');
    await page.getByRole('button', { name: '저장', exact: true }).click();
    await page.getByText('저장됨', { exact: true }).waitFor();
    await page.reload();
    await page
      .getByRole('heading', { name: '브라우저 수정 문서', exact: true })
      .waitFor();
    await page.getByRole('button', { name: '수정', exact: true }).click();
    await page.getByLabel('문서 제목', { exact: true }).fill('보존할 입력');
    const documentId = documentUrl.split('/').at(-1);
    const current = (await request('staff', '/' + documentId)).data;
    assert.equal(
      (
        await request('lead', '/' + documentId, 'PATCH', {
          title: '다른 사용자 변경',
          version: current.version,
        })
      ).status,
      200,
    );
    await page.getByRole('button', { name: '저장', exact: true }).click();
    await page
      .getByRole('button', { name: '최신 문서 불러오기', exact: true })
      .waitFor();
    assert.equal(
      await page.getByLabel('문서 제목', { exact: true }).inputValue(),
      '보존할 입력',
    );
    assert.deepEqual(errors, []);
    console.log(
      'PASS: Chrome login, create, edit, save, reload and conflict draft preservation.',
    );
  }
  await db.execute(
    'UPDATE identity_auth_test.app_user SET must_change_password=1 WHERE id=?',
    [users.staff],
  );
  assert.equal((await request('staff')).data.code, 'PASSWORD_CHANGE_REQUIRED');
  await db.execute(
    'UPDATE identity_auth_test.app_user SET is_active=0 WHERE id=?',
    [users.lab],
  );
  assert.equal((await request('lab')).status, 401);
  await new Promise((resolve) => {
    server.once('exit', resolve);
    server.kill('SIGTERM');
  });
  assert.equal((await request('lead')).status, 503);
  console.log(
    'PASS: real MySQL + Identity + Document CRUD, CSRF, reference validation, department/admin permissions, version conflict, outbox atomicity, pagination, disabled account and fail-closed authentication.',
  );
} finally {
  if (browser) await browser.close();
  for (const child of [web, documentServer, server])
    if (child && child.exitCode === null && child.signalCode === null) {
      const stopped = new Promise((resolve) => child.once('exit', resolve));
      child.kill('SIGTERM');
      await stopped;
    }
  if (db) await db.end();
  if (started) await exec('docker', ['stop', container]);
}
