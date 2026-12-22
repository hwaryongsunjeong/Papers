import { RetiredUsersSync } from '../dist/v2/retired-users.js';
import { checkInternalApi } from './check-internal-api.mjs';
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
  documentHistoryResponseSchema,
  documentCommentsResponseSchema,
  documentNotificationsResponseSchema,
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
let failed = false;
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
      .replace(/^[ \t]*-- .*$/gm, '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean))
      await db.query(statement);
  }
  await db.query('CREATE DATABASE document_test');
  await db.query('USE document_test');
  for (const name of (
    await readdir(new URL('../migrations-v2/', import.meta.url))
  )
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    const migration = await readFile(
      new URL('../migrations-v2/' + name, import.meta.url),
      'utf8',
    );
    for (const statement of migration
      .replace(/^[ \t]*-- .*$/gm, '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean))
      await db.query(statement);
  }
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
    const response = await fetch(
      documentBase + (path.startsWith('/v2/') ? path : '/v2/documents' + path),
      {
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
      },
    );
    const data = response.status === 204 ? undefined : await response.json();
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
  const workflow = (
    await request('staff', '', 'POST', {
      title: 'Workflow',
      reviewer_id: users.lead,
      cc_ids: [users.staff],
    })
  ).data;
  const transition = (actor, action, version, reason) =>
    request(actor, '/' + workflow.id + '/' + action, 'POST', {
      version,
      ...(reason === undefined ? {} : { reason }),
    });
  assert.equal((await transition('lab', 'request-review', 1)).status, 404);
  assert.equal((await transition('staff', 'approve', 1)).status, 403);
  assert.equal(
    (await transition('lead', 'approve', 1)).data.code,
    'INVALID_TRANSITION',
  );
  assert.equal((await transition('lead', 'reject', 1, ' ')).status, 400);
  assert.equal(
    (
      await request(
        'staff',
        '/' + workflow.id + '/request-review',
        'POST',
        { version: 1 },
        false,
      )
    ).status,
    403,
  );
  const reviewing = await transition('staff', 'request-review', 1);
  assert.equal(reviewing.status, 200, JSON.stringify(reviewing.data));
  assert.equal(reviewing.data.status, 'review');
  assert.equal(reviewing.data.editable, false);
  const [reviewNotifications] = await db.query(
    'SELECT recipient_user_id FROM notification WHERE document_id=?',
    [workflow.id],
  );
  assert.deepEqual(
    reviewNotifications.map((n) => n.recipient_user_id),
    [users.lead],
  );
  assert.equal(
    (await transition('staff', 'request-review', 2)).data.code,
    'INVALID_TRANSITION',
  );
  const rejecting = await transition('lead', 'reject', 2, '  보완해 주세요  ');
  assert.equal(rejecting.status, 200);
  assert.equal(rejecting.data.rejection_reason, '보완해 주세요');
  assert.equal(rejecting.data.editable, true);
  const [rejections] = await db.query(
    "SELECT text,author_user_id FROM comment WHERE document_id=? AND comment_type='rejection'",
    [workflow.id],
  );
  assert.deepEqual(rejections, [
    { text: '보완해 주세요', author_user_id: users.lead },
  ]);
  const [notices] = await db.query(
    "SELECT recipient_user_id FROM notification WHERE document_id=? AND type='reject'",
    [workflow.id],
  );
  assert.equal(notices.length, 1);
  assert.equal(
    (await transition('staff', 'request-review', 3)).data.rejection_reason,
    null,
  );
  await db.execute(
    'INSERT INTO identity_auth_test.notification_preference(user_id,review) VALUES (?,0)',
    [users.staff],
  );
  const race = await Promise.all([
    transition('lead', 'approve', 4),
    transition('lead', 'reject', 4, '다시 검토'),
  ]);
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  assert.equal(
    race.find((r) => r.status === 409).data.code,
    'VERSION_CONFLICT',
  );
  const [history] = await db.query(
    'SELECT * FROM document_status_history WHERE document_id=? ORDER BY id',
    [workflow.id],
  );
  assert.equal(history.length, 4);
  const [outbox] = await db.query(
    'SELECT * FROM document_outbox WHERE aggregate_id=?',
    [workflow.id],
  );
  assert.equal(outbox.length, 5);
  const [noNotice] = await db.query(
    "SELECT * FROM notification WHERE document_id=? AND type IN ('approve','reject')",
    [workflow.id],
  );
  assert.equal(noNotice.length, 1);
  await db.execute(
    'DELETE FROM identity_auth_test.notification_preference WHERE user_id=?',
    [users.staff],
  );
  const self = (await request('lead', '', 'POST', { title: 'Self approval' }))
    .data;
  assert.equal(
    (
      await request('lead', '/' + self.id + '/request-review', 'POST', {
        version: 1,
      })
    ).status,
    200,
  );
  const approved = await request('lead', '/' + self.id + '/approve', 'POST', {
    version: 2,
  });
  assert.equal(approved.status, 200);
  assert.equal(approved.data.confirmed_by.id, users.lead);
  assert.ok(approved.data.confirmed_at);
  assert.deepEqual(approved.data.actions, []);
  assert.equal(
    (
      await request('admin', '/' + self.id + '/reject', 'POST', {
        version: 3,
        reason: 'no',
      })
    ).status,
    403,
  );
  const [broadcast] = await db.query(
    "SELECT recipient_user_id FROM notification WHERE document_id=? AND type='review-request'",
    [self.id],
  );
  assert.deepEqual(
    broadcast.map((n) => n.recipient_user_id),
    [users.lead],
  );
  const atomic = (
    await request('staff', '', 'POST', { title: 'Atomic transition' })
  ).data;
  await request('staff', '/' + atomic.id + '/request-review', 'POST', {
    version: 1,
  });
  await db.query(
    "CREATE TRIGGER fail_workflow_event BEFORE INSERT ON document_outbox FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test rollback'",
  );
  try {
    assert.equal(
      (
        await request('lead', '/' + atomic.id + '/reject', 'POST', {
          version: 2,
          reason: '롤백',
        })
      ).status,
      503,
    );
  } finally {
    await db.query('DROP TRIGGER fail_workflow_event');
  }
  const unchanged = (await request('staff', '/' + atomic.id)).data;
  assert.equal(unchanged.status, 'review');
  assert.equal(unchanged.version, 2);
  assert.equal(unchanged.rejection_reason, null);
  const [atomicCounts] = await db.query(
    'SELECT (SELECT COUNT(*) FROM document_status_history WHERE document_id=?) AS history,(SELECT COUNT(*) FROM comment WHERE document_id=?) AS comments,(SELECT COUNT(*) FROM notification WHERE document_id=?) AS notices',
    [atomic.id, atomic.id, atomic.id],
  );
  assert.deepEqual(atomicCounts, [{ history: 1, comments: 0, notices: 1 }]);
  console.log(
    'PASS: review/reject/resubmit/approve, permissions, self approval, notification preferences and deduplication, concurrent decisions and rollback of all workflow records.',
  );
  for (const feed of ['history', 'comments']) {
    assert.equal(
      (await request('lab', '/' + atomic.id + '/' + feed)).status,
      404,
    );
    assert.equal(
      (await request('admin', '/' + atomic.id + '/' + feed)).status,
      404,
    );
    assert.equal(
      (await request('anonymous', '/' + atomic.id + '/' + feed)).status,
      401,
    );
    assert.equal(
      (await request('staff', '/' + atomic.id + '/' + feed + '?limit=101'))
        .status,
      400,
    );
  }
  const firstHistory = documentHistoryResponseSchema.parse(
    (await request('staff', '/' + workflow.id + '/history?limit=2')).data,
  );
  assert.equal(firstHistory.items.length, 2);
  assert.ok(firstHistory.next_cursor);
  const nextHistory = documentHistoryResponseSchema.parse(
    (
      await request(
        'staff',
        '/' +
          workflow.id +
          '/history?limit=2&cursor=' +
          encodeURIComponent(firstHistory.next_cursor),
      )
    ).data,
  );
  assert.equal(nextHistory.items.length, 2);
  assert.equal(nextHistory.next_cursor, null);
  assert.equal(nextHistory.items[0].reason, '보완해 주세요');
  assert.equal(nextHistory.items[0].actor.id, users.lead);
  assert.equal(
    (
      await request(
        'lead',
        '/' +
          workflow.id +
          '/history?cursor=' +
          encodeURIComponent(firstHistory.next_cursor),
      )
    ).data.code,
    'INVALID_CURSOR',
  );
  assert.equal(
    (
      await request(
        'staff',
        '/' +
          workflow.id +
          '/comments?cursor=' +
          encodeURIComponent(firstHistory.next_cursor),
      )
    ).data.code,
    'INVALID_CURSOR',
  );
  const hugeId = '9007199254740993';
  await db.execute(
    "INSERT INTO comment(id,document_id,author_user_id,author_name,author_role_in_doc,text,comment_type) VALUES (?,?,?,'직원','author','일반 댓글 <script>는 텍스트입니다','general')",
    [hugeId, workflow.id, users.staff],
  );
  await db.execute(
    "INSERT INTO comment(document_id,author_user_id,author_name,author_role_in_doc,text,parent_comment_id,comment_type,edited_at) VALUES (?,?,'직원','author','작성자 답글',?,'general',UTC_TIMESTAMP(3))",
    [workflow.id, users.staff, hugeId],
  );
  const firstComments = documentCommentsResponseSchema.parse(
    (await request('staff', '/' + workflow.id + '/comments?limit=1')).data,
  );
  assert.equal(firstComments.items[0].parent_id, hugeId);
  assert.ok(firstComments.items[0].edited_at);
  const nextComments = documentCommentsResponseSchema.parse(
    (
      await request(
        'staff',
        '/' +
          workflow.id +
          '/comments?limit=1&cursor=' +
          encodeURIComponent(firstComments.next_cursor),
      )
    ).data,
  );
  assert.equal(nextComments.items[0].id, hugeId);
  assert.equal(
    (await request('admin', '/' + self.id + '/history')).status,
    200,
  );
  const noticesBefore = documentNotificationsResponseSchema.parse(
    (await request('lead', '/v2/notifications?limit=1')).data,
  );
  assert.ok(noticesBefore.unread_count > 1);
  assert.equal(noticesBefore.items.length, 1);
  const noticeId = noticesBefore.items[0].id;
  assert.equal(
    (await request('staff', '/v2/notifications/' + noticeId + '/read', 'POST'))
      .status,
    404,
  );
  assert.equal(
    (
      await request(
        'lead',
        '/v2/notifications/' + noticeId + '/read',
        'POST',
        undefined,
        false,
      )
    ).status,
    403,
  );
  assert.equal(
    (await request('lead', '/v2/notifications/' + noticeId + '/read', 'POST'))
      .status,
    204,
  );
  assert.equal(
    (await request('lead', '/v2/notifications/' + noticeId + '/read', 'POST'))
      .status,
    204,
  );
  const noticesAfter = (await request('lead', '/v2/notifications')).data;
  assert.equal(noticesAfter.unread_count, noticesBefore.unread_count - 1);
  assert.ok(noticesAfter.items.find((n) => n.id === noticeId).read);
  const unreadNotices = (await request('lead', '/v2/notifications?unread=true'))
    .data;
  assert.ok(unreadNotices.items.every((n) => !n.read));
  assert.equal(
    (
      await request(
        'lead',
        '/v2/notifications?unread=true&cursor=' +
          encodeURIComponent(noticesBefore.next_cursor),
      )
    ).data.code,
    'INVALID_CURSOR',
  );
  const noticeNext = (
    await request(
      'lead',
      '/v2/notifications?limit=1&cursor=' +
        encodeURIComponent(noticesBefore.next_cursor),
    )
  ).data;
  assert.notEqual(noticeNext.items[0].id, noticeId);
  const hiddenDoc = (
    await request('lab', '', 'POST', { title: '숨겨진 알림 제목' })
  ).data;
  await db.execute(
    "INSERT INTO notification(recipient_user_id,document_id,document_title,type) VALUES (?,?,'숨겨진 알림 제목','comment')",
    [users.lead, hiddenDoc.id],
  );
  const [hiddenRows] = await db.query(
    'SELECT CAST(id AS CHAR) AS id FROM notification WHERE document_id=?',
    [hiddenDoc.id],
  );
  assert.equal(
    (await request('lead', '/v2/notifications')).data.unread_count,
    noticesAfter.unread_count,
  );
  assert.ok(
    !(await request('lead', '/v2/notifications')).data.items.some(
      (n) => n.document.id === hiddenDoc.id,
    ),
  );
  assert.equal(
    (
      await request(
        'lead',
        '/v2/notifications/' + hiddenRows[0].id + '/read',
        'POST',
      )
    ).status,
    404,
  );
  assert.equal(
    (await request('lead', '/v2/notifications/read-all', 'POST')).status,
    204,
  );
  assert.equal(
    (await request('lead', '/v2/notifications?unread=true')).data.unread_count,
    0,
  );
  const [hiddenUnread] = await db.query(
    'SELECT read_at FROM notification WHERE document_id=?',
    [hiddenDoc.id],
  );
  assert.equal(hiddenUnread[0].read_at, null);
  await db.execute(
    'UPDATE document SET deleted_at=UTC_TIMESTAMP(3) WHERE id=?',
    [hiddenDoc.id],
  );
  assert.equal(
    (await request('lab', '/' + hiddenDoc.id + '/history')).status,
    404,
  );
  console.log(
    'PASS: history/comment pagination and visibility, bigint comment/reply IDs, notification ownership/visibility/count/filter, idempotent read and read-all with CSRF.',
  );
  const commentDoc = (
    await request('staff', '', 'POST', {
      title: '댓글 통합 검증',
      reviewer_id: users.lead,
      cc_ids: [users.staff],
    })
  ).data;
  const commentPath = '/' + commentDoc.id + '/comments';
  assert.equal(
    (await request('lab', commentPath, 'POST', { text: '불가' })).status,
    404,
  );
  assert.equal(
    (await request('anonymous', commentPath, 'POST', { text: '불가' })).status,
    401,
  );
  assert.equal(
    (await request('staff', commentPath, 'POST', { text: 'CSRF' }, false))
      .status,
    403,
  );
  assert.equal(
    (
      await request('staff', commentPath, 'POST', {
        text: ' ',
        author_id: users.lead,
      })
    ).status,
    400,
  );
  assert.equal(
    (await request('staff', commentPath, 'POST', { text: 'a'.repeat(4001) }))
      .status,
    400,
  );
  assert.equal(
    (
      await request('admin', '/' + self.id + '/comments', 'POST', {
        text: '불가',
      })
    ).status,
    403,
  );
  await db.execute(
    'INSERT INTO identity_auth_test.notification_preference(user_id,comments) VALUES (?,0)',
    [users.staff],
  );
  const createdComment = await request('lead', commentPath, 'POST', {
    text: ' 첫 댓글 ',
  });
  assert.equal(createdComment.status, 201);
  assert.equal(createdComment.data.text, '첫 댓글');
  assert.equal(createdComment.data.author_role, 'reviewer');
  assert.ok(BigInt(createdComment.data.id) > 9007199254740993n);
  const commentId = createdComment.data.id;
  const [commentNotices] = await db.query(
    "SELECT recipient_user_id FROM notification WHERE document_id=? AND type='comment'",
    [commentDoc.id],
  );
  assert.deepEqual(
    commentNotices.map((n) => n.recipient_user_id),
    [users.lead],
  );
  await db.execute(
    'DELETE FROM identity_auth_test.notification_preference WHERE user_id=?',
    [users.staff],
  );
  assert.equal(
    (
      await request('staff', '/v2/comments/' + commentId, 'PATCH', {
        text: '남의 댓글',
      })
    ).status,
    403,
  );
  assert.equal(
    (await request('lab', '/v2/comments/' + commentId, 'DELETE')).status,
    404,
  );
  const editedComment = await request(
    'lead',
    '/v2/comments/' + commentId,
    'PATCH',
    { text: '수정 댓글' },
  );
  assert.equal(editedComment.status, 200);
  assert.ok(editedComment.data.edited_at);
  assert.equal(
    (
      await request('lead', commentPath, 'POST', {
        text: '작성자 아님',
        parent_id: commentId,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request('staff', commentPath, 'POST', {
        text: '다른 문서',
        parent_id: hugeId,
      })
    ).status,
    404,
  );
  const replyRace = await Promise.all([
    request('staff', commentPath, 'POST', {
      text: '답글 A',
      parent_id: commentId,
    }),
    request('staff', commentPath, 'POST', {
      text: '답글 B',
      parent_id: commentId,
    }),
  ]);
  assert.deepEqual(replyRace.map((r) => r.status).sort(), [201, 409]);
  assert.equal(
    replyRace.find((r) => r.status === 409).data.code,
    'REPLY_LIMIT',
  );
  const reply = replyRace.find((r) => r.status === 201).data;
  assert.equal(
    (
      await request('staff', commentPath, 'POST', {
        text: '중첩 답글',
        parent_id: reply.id,
      })
    ).data.code,
    'INVALID_PARENT',
  );
  assert.equal(
    (await request('staff', '/v2/comments/' + commentId, 'DELETE')).status,
    403,
  );
  assert.equal(
    (await request('lead', '/v2/comments/' + commentId, 'DELETE')).status,
    204,
  );
  assert.equal(
    (await request('lead', '/v2/comments/' + commentId, 'DELETE')).status,
    204,
  );
  const deletedParent = (await request('staff', commentPath)).data.items.find(
    (c) => c.id === commentId,
  );
  assert.equal(deletedParent.deleted, true);
  assert.equal(deletedParent.text, '삭제된 댓글입니다.');
  assert.equal(
    (
      await request('lead', '/v2/comments/' + commentId, 'PATCH', {
        text: '복원',
      })
    ).status,
    404,
  );
  assert.equal(
    (await request('staff', '/v2/comments/' + reply.id, 'DELETE')).status,
    204,
  );
  assert.equal((await request('staff', commentPath)).data.items.length, 0);
  const rejectionRows = (
    await request('lead', '/' + workflow.id + '/comments')
  ).data.items.filter((c) => c.comment_type === 'rejection');
  assert.equal(
    (await request('lead', '/v2/comments/' + rejectionRows[0].id, 'DELETE'))
      .status,
    403,
  );
  const [beforeDecision] = await db.query(
    'SELECT rejection_reason FROM document WHERE id=?',
    [workflow.id],
  );
  assert.equal(
    (
      await request('lead', '/v2/comments/' + rejectionRows[0].id, 'PATCH', {
        text: '수정된 코멘트',
      })
    ).status,
    200,
  );
  const [afterDecision] = await db.query(
    'SELECT rejection_reason FROM document WHERE id=?',
    [workflow.id],
  );
  assert.deepEqual(afterDecision, beforeDecision);
  await db.query(
    "CREATE TRIGGER fail_comment_notice BEFORE INSERT ON notification FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test rollback'",
  );
  try {
    assert.equal(
      (
        await request('staff', commentPath, 'POST', {
          text: '알림과 함께 롤백',
        })
      ).status,
      503,
    );
  } finally {
    await db.query('DROP TRIGGER fail_comment_notice');
  }
  assert.equal((await request('staff', commentPath)).data.items.length, 0);
  assert.equal((await request('staff', '/' + commentDoc.id)).data.version, 1);
  console.log(
    'PASS: comment create/edit/delete ownership, big IDs, atomic notifications/preferences, one author reply under concurrency, nested reply rejection, parent tombstone and protected rejection comments.',
  );
  const personalDoc = (
    await request('staff', '', 'POST', {
      title: '삭제 검증',
      body: [{ type: 'paragraph', content: '보존 본문' }],
      reviewer_id: users.lead,
    })
  ).data;
  const personalPath = '/' + personalDoc.id;
  const commentBeforeDelete = (
    await request('lead', personalPath + '/comments', 'POST', {
      text: '삭제 후 접근 차단',
    })
  ).data;
  const preflight = await fetch(
    documentBase + '/v2/documents' + personalPath + '/star',
    {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'PUT',
        'Access-Control-Request-Headers': 'x-csrf-token',
      },
    },
  );
  assert.equal(preflight.status, 204);
  assert.ok(
    preflight.headers.get('access-control-allow-methods').includes('PUT'),
  );
  assert.equal(
    (await request('anonymous', personalPath + '/star', 'PUT')).status,
    401,
  );
  assert.equal(
    (await request('staff', personalPath + '/star', 'PUT', undefined, false))
      .status,
    403,
  );
  assert.equal(
    (await request('lab', personalPath + '/star', 'PUT')).status,
    404,
  );
  assert.equal(
    (await request('admin', personalPath + '/star', 'PUT')).status,
    404,
  );
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await request('staff', personalPath + '/star', 'PUT')).status,
      204,
    );
  assert.equal((await request('staff', personalPath)).data.starred, true);
  assert.equal((await request('lead', personalPath)).data.starred, false);
  assert.ok(
    (await request('staff', '?starred=true')).data.items.some(
      (doc) => doc.id === personalDoc.id,
    ),
  );
  assert.ok(
    !(await request('lead', '?starred=true')).data.items.some(
      (doc) => doc.id === personalDoc.id,
    ),
  );
  assert.equal(
    (await request('lead', personalPath + '/star', 'PUT')).status,
    204,
  );
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await request('staff', personalPath + '/star', 'DELETE')).status,
      204,
    );
  assert.equal((await request('staff', personalPath)).data.starred, false);
  assert.equal((await request('lead', personalPath)).data.starred, true);
  assert.equal((await request('staff', personalPath)).data.version, 1);
  const [starEvents] = await db.query(
    'SELECT COUNT(*) AS total FROM document_outbox WHERE aggregate_id=?',
    [personalDoc.id],
  );
  assert.equal(starEvents[0].total, 1);
  assert.equal(
    (await request('admin', '/' + self.id + '/star', 'PUT')).status,
    204,
  );
  assert.equal((await request('admin', '/' + self.id)).data.starred, true);
  assert.equal((await request('lead', personalPath, 'DELETE')).status, 403);
  assert.equal((await request('lab', personalPath, 'DELETE')).status, 404);
  assert.equal(
    (await request('staff', personalPath, 'DELETE', undefined, false)).status,
    403,
  );
  for (const status of ['review', 'rejected', 'confirmed']) {
    await db.execute('UPDATE document SET status=? WHERE id=?', [
      status,
      personalDoc.id,
    ]);
    assert.equal(
      (await request('staff', personalPath, 'DELETE')).data.code,
      'DOCUMENT_LOCKED',
    );
  }
  assert.equal((await request('admin', personalPath, 'DELETE')).status, 403);
  await db.execute(
    "UPDATE document SET status='draft',kind='lms_summary' WHERE id=?",
    [personalDoc.id],
  );
  assert.equal(
    (await request('staff', personalPath, 'DELETE')).data.code,
    'DOCUMENT_LOCKED',
  );
  await db.execute("UPDATE document SET kind='general' WHERE id=?", [
    personalDoc.id,
  ]);
  await db.query(
    "CREATE TRIGGER fail_delete_event BEFORE INSERT ON document_outbox FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test rollback'",
  );
  try {
    assert.equal((await request('staff', personalPath, 'DELETE')).status, 503);
  } finally {
    await db.query('DROP TRIGGER fail_delete_event');
  }
  assert.equal((await request('staff', personalPath)).data.version, 1);
  const unreadBeforeDelete = (await request('staff', '/v2/notifications')).data
    .unread_count;
  assert.equal((await request('staff', personalPath, 'DELETE')).status, 204);
  assert.equal((await request('staff', personalPath, 'DELETE')).status, 404);
  for (const suffix of ['', '/history', '/comments'])
    assert.equal((await request('staff', personalPath + suffix)).status, 404);
  assert.equal(
    (await request('staff', personalPath + '/star', 'PUT')).status,
    404,
  );
  assert.equal(
    (
      await request('lead', '/v2/comments/' + commentBeforeDelete.id, 'PATCH', {
        text: '불가',
      })
    ).status,
    404,
  );
  assert.ok(
    !(await request('staff', '?q=보존')).data.items.some(
      (doc) => doc.id === personalDoc.id,
    ),
  );
  assert.ok(
    !(await request('lead', '?starred=true')).data.items.some(
      (doc) => doc.id === personalDoc.id,
    ),
  );
  assert.equal(
    (await request('staff', '/v2/notifications')).data.unread_count,
    unreadBeforeDelete - 1,
  );
  const [deletedRows] = await db.query(
    'SELECT deleted_by,deleted_at,version,body_blocks,body_text FROM document WHERE id=?',
    [personalDoc.id],
  );
  assert.equal(deletedRows[0].deleted_by, users.staff);
  assert.ok(deletedRows[0].deleted_at);
  assert.equal(deletedRows[0].version, 2);
  assert.ok(deletedRows[0].body_text.includes('보존 본문'));
  const [deletionEvents] = await db.query(
    'SELECT payload FROM document_outbox WHERE aggregate_id=?',
    [personalDoc.id],
  );
  assert.equal(deletionEvents.length, 2);
  assert.ok(
    deletionEvents.some(
      (event) =>
        event.payload.change === 'deleted' &&
        event.payload.deleted === true &&
        event.payload.version === 2,
    ),
  );
  const raceDoc = (
    await request('staff', '', 'POST', { title: '삭제 검토 경쟁' })
  ).data;
  const deleteReviewRace = await Promise.all([
    request('staff', '/' + raceDoc.id, 'DELETE'),
    request('staff', '/' + raceDoc.id + '/request-review', 'POST', {
      version: 1,
    }),
  ]);
  assert.ok(
    (deleteReviewRace[0].status === 204 &&
      deleteReviewRace[1].status === 404) ||
      (deleteReviewRace[0].status === 409 &&
        deleteReviewRace[1].status === 200),
  );
  console.log(
    'PASS: personal star isolation/idempotency/CSRF/CORS, author draft deletion rules, content preservation and access revocation, atomic deletion event and delete/review race.',
  );
  // Library permissions, personal state, optimistic writes and copied content.
  const lib = '/v2/library-items';
  const libraryDraft = {
    item_type: 'template',
    name: '통합 검증 양식',
    description: '서버 저장',
    scope: 'service',
    category_label: '업무',
    content_blocks: [{ type: 'paragraph', content: '라이브러리 원문' }],
  };
  const builtins = await request('staff', lib);
  assert.equal(builtins.status, 200);
  assert.ok(
    builtins.data.items.some((i) => i.readonly && i.scope === 'common'),
  );
  assert.ok(
    builtins.data.items.every(
      (i) => i.scope !== 'lab' && !('content_blocks' in i),
    ),
  );
  const builtin = builtins.data.items.find((i) => i.readonly);
  assert.equal(
    (await request('staff', lib + '/' + builtin.id, 'DELETE')).status,
    403,
  );
  assert.equal(
    (await request('staff', lib, 'POST', libraryDraft, false)).status,
    403,
  );
  assert.equal((await request('admin', lib, 'POST', libraryDraft)).status, 403);
  assert.equal(
    (await request('staff', lib, 'POST', { ...libraryDraft, scope: 'lab' }))
      .status,
    403,
  );
  const libraryCreated = await request('staff', lib, 'POST', libraryDraft);
  assert.equal(libraryCreated.status, 201);
  const libraryId = libraryCreated.data.id;
  assert.match(libraryId, /^[0-9]+$/);
  assert.equal((await request('lab', lib + '/' + libraryId)).status, 404);
  assert.equal(
    (await request('lead', lib + '/' + libraryId, 'DELETE')).status,
    403,
  );
  const { item_type: ignoredType, ...editLibrary } = libraryDraft;
  assert.equal(
    (
      await request('lead', lib + '/' + libraryId, 'PATCH', {
        ...editLibrary,
        version: 1,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request('staff', lib + '/' + libraryId, 'PATCH', {
        ...editLibrary,
        name: '수정한 양식',
        version: 1,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request('staff', lib + '/' + libraryId, 'PATCH', {
        ...editLibrary,
        version: 1,
      })
    ).status,
    409,
  );
  for (let n = 0; n < 2; n++)
    assert.equal(
      (await request('staff', lib + '/' + libraryId + '/favorite', 'PUT'))
        .status,
      204,
    );
  assert.equal(
    (await request('staff', lib + '/' + libraryId)).data.favorite,
    true,
  );
  assert.equal(
    (await request('lead', lib + '/' + libraryId)).data.favorite,
    false,
  );
  assert.ok(
    (await request('staff', lib + '?favorite=true')).data.items.some(
      (i) => i.id === libraryId,
    ),
  );
  const copied = await request('staff', '', 'POST', {
    title: '양식으로 만든 문서',
    template_id: libraryId,
  });
  assert.equal(copied.status, 201);
  assert.deepEqual(copied.data.body, libraryDraft.content_blocks);
  assert.equal(
    (
      await request(
        'staff',
        '/v2/me/library/recent?item_type=template&department_key=service',
      )
    ).data.items[0].id,
    libraryId,
  );
  assert.equal(
    (
      await request('staff', lib + '/' + libraryId + '/uses', 'POST', {
        department_key: 'lab',
      })
    ).status,
    403,
  );
  const personalLibrary = await request('staff', lib, 'POST', {
    ...libraryDraft,
    item_type: 'block',
    scope: 'personal',
  });
  assert.equal(personalLibrary.status, 201);
  assert.equal(
    (await request('lead', lib + '/' + personalLibrary.data.id)).status,
    404,
  );
  assert.equal(
    (
      await request(
        'staff',
        lib + '/' + personalLibrary.data.id + '/uses',
        'POST',
        { department_key: 'service' },
      )
    ).status,
    204,
  );
  assert.equal(
    (
      await request(
        'staff',
        '/v2/me/library/recent?item_type=block&department_key=service',
      )
    ).data.items[0].id,
    personalLibrary.data.id,
  );
  assert.equal(
    (await request('staff', lib + '/' + libraryId, 'DELETE')).status,
    204,
  );
  assert.equal((await request('staff', lib + '/' + libraryId)).status, 404);
  assert.equal(
    (await request('staff', lib + '?favorite=true')).data.items.some(
      (i) => i.id === libraryId,
    ),
    false,
  );
  assert.deepEqual(
    (await request('staff', '/' + copied.data.id)).data.body,
    libraryDraft.content_blocks,
  );
  console.log(
    'PASS: library defaults, scope/owner/CSRF, version conflicts, private favorites/recent, template copy and soft deletion.',
  );
  async function preferences(name, body, csrf = true) {
    const session = sessions[name];
    const response = await fetch(
      identityBase + '/v2/me/notification-preferences',
      {
        method: body === undefined ? 'GET' : 'PUT',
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
      },
    );
    return { status: response.status, data: await response.json() };
  }
  assert.equal((await preferences('anonymous')).status, 401);
  assert.deepEqual((await preferences('admin')).data, {
    comments: true,
    review: true,
    summary: false,
  });
  assert.equal(
    (
      await preferences(
        'staff',
        { comments: false, review: false, summary: false },
        false,
      )
    ).status,
    403,
  );
  assert.equal((await preferences('staff', { comments: false })).status, 400);
  assert.equal(
    (
      await preferences('staff', {
        comments: 'false',
        review: false,
        summary: false,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await preferences('staff', {
        comments: false,
        review: false,
        summary: false,
        user_id: users.lead,
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await preferences('staff', {
        comments: false,
        review: false,
        summary: true,
      })
    ).status,
    200,
  );
  assert.deepEqual((await preferences('staff')).data, {
    comments: false,
    review: false,
    summary: true,
  });
  assert.deepEqual((await preferences('admin')).data, {
    comments: true,
    review: true,
    summary: false,
  });
  const preferenceDoc = (
    await request('staff', '', 'POST', {
      title: '알림 설정 검증',
      reviewer_id: users.lead,
    })
  ).data;
  await preferences('lead', { comments: true, review: false, summary: false });
  await request('staff', '/' + preferenceDoc.id + '/request-review', 'POST', {
    version: 1,
  });
  let [preferenceNotifications] = await db.query(
    'SELECT id FROM notification WHERE document_id=?',
    [preferenceDoc.id],
  );
  assert.equal(preferenceNotifications.length, 0);
  await request('lead', '/' + preferenceDoc.id + '/reject', 'POST', {
    version: 2,
    reason: '설정 검증',
  });
  await preferences('lead', { comments: true, review: true, summary: false });
  await request('staff', '/' + preferenceDoc.id + '/request-review', 'POST', {
    version: 3,
  });
  [preferenceNotifications] = await db.query(
    "SELECT id FROM notification WHERE document_id=? AND recipient_user_id=? AND type='review-request'",
    [preferenceDoc.id, users.lead],
  );
  assert.equal(preferenceNotifications.length, 1);
  const prefComment = await request(
    'lead',
    '/' + preferenceDoc.id + '/comments',
    'POST',
    { text: '댓글 알림 꺼짐' },
  );
  assert.equal(prefComment.status, 201);
  let [staffNotices] = await db.query(
    'SELECT id FROM notification WHERE document_id=? AND recipient_user_id=?',
    [preferenceDoc.id, users.staff],
  );
  assert.equal(staffNotices.length, 0);
  await preferences('staff', { comments: true, review: true, summary: false });
  await request('lead', '/' + preferenceDoc.id + '/comments', 'POST', {
    text: '댓글 알림 켜짐',
  });
  [staffNotices] = await db.query(
    "SELECT id FROM notification WHERE document_id=? AND recipient_user_id=? AND type='comment'",
    [preferenceDoc.id, users.staff],
  );
  assert.equal(staffNotices.length, 1);
  const prefCors = await fetch(
    identityBase + '/v2/me/notification-preferences',
    {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'PUT',
        'Access-Control-Request-Headers': 'content-type,x-csrf-token',
      },
    },
  );
  assert.ok(
    prefCors.headers.get('access-control-allow-methods').includes('PUT'),
  );
  console.log(
    'PASS: notification preference defaults/ownership/CSRF/strict input/persistence/CORS and Document review/comment notification opt-out and opt-in.',
  );
  async function profile(name, body, csrf = true) {
    const session = sessions[name];
    const response = await fetch(identityBase + '/v2/me/profile', {
      method: body === undefined ? 'GET' : 'PATCH',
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
    });
    return { status: response.status, data: await response.json() };
  }
  assert.equal((await profile('anonymous')).status, 401);
  const defaultProfile = await profile('staff');
  assert.equal(defaultProfile.status, 200);
  assert.equal(defaultProfile.data.display_name, sessions.staff.user.name);
  assert.equal(defaultProfile.data.contact_email, null);
  assert.equal(defaultProfile.data.intro, '');
  assert.ok(Number.isFinite(Date.parse(defaultProfile.data.updated_at)));
  assert.equal(
    (await profile('staff', { display_name: '위조' }, false)).status,
    403,
  );
  for (const invalid of [
    { display_name: ' ' },
    { display_name: '가'.repeat(41) },
    { intro: '가'.repeat(161) },
    { contact_email: 'bad' },
    { contact_email: '' },
    { user_id: users.lead },
    { name: '계정 변경' },
    { login_id: 'change@example.com' },
    { role: 'ADMIN' },
  ])
    assert.equal((await profile('staff', invalid)).status, 400);
  const savedProfile = await profile('staff', {
    display_name: ' 표시 이름 ',
    contact_email: 'contact@example.com',
    intro: ' 소개 ',
  });
  assert.equal(savedProfile.status, 200);
  assert.equal(savedProfile.data.display_name, '표시 이름');
  assert.equal(savedProfile.data.intro, '소개');
  assert.equal(
    (await profile('lead')).data.display_name,
    sessions.lead.user.name,
  );
  await Promise.all([
    profile('staff', { display_name: '동시 이름' }),
    profile('staff', { intro: '동시 소개' }),
  ]);
  const concurrentProfile = (await profile('staff')).data;
  assert.equal(concurrentProfile.display_name, '동시 이름');
  assert.equal(concurrentProfile.intro, '동시 소개');
  assert.equal(concurrentProfile.contact_email, 'contact@example.com');
  assert.equal(
    (await profile('staff', { contact_email: null })).data.contact_email,
    null,
  );
  const [accountAfterProfile] = await db.query(
    'SELECT name,login_id,version FROM identity_auth_test.app_user WHERE id=?',
    [users.staff],
  );
  assert.equal(accountAfterProfile[0].name, sessions.staff.user.name);
  assert.equal(accountAfterProfile[0].login_id, 'staff@example.com');
  assert.equal(
    (await profile('admin', { display_name: '대표 표시 이름' })).status,
    200,
  );
  await profile('staff', {
    display_name: sessions.staff.user.name,
    intro: '',
    contact_email: null,
  });
  console.log(
    'PASS: profile defaults/strict input/CSRF/ownership, concurrent partial updates, contact clearing and account identity preservation.',
  );
  const searchTerm = '검색검증-' + randomBytes(4).toString('hex');
  const bodyTerm = '본문전용-' + randomBytes(4).toString('hex');
  const searchDocs = [];
  for (let i = 0; i < 22; i++) {
    const created = await request('staff', '', 'POST', {
      title: searchTerm + ' ' + String(i).padStart(2, '0'),
      body: [
        {
          type: 'paragraph',
          content: i === 0 ? bodyTerm + ' %_' : '검색 본문',
        },
      ],
    });
    assert.equal(created.status, 201);
    searchDocs.push(created.data);
  }
  await request('staff', '/' + searchDocs[20].id, 'DELETE');
  await request('staff', '/' + searchDocs[21].id + '/request-review', 'POST', {
    version: 1,
  });
  await request('lead', '/' + searchDocs[21].id + '/approve', 'POST', {
    version: 2,
  });
  await request('staff', '/' + searchDocs[0].id + '/star', 'PUT');
  const labSearch = (
    await request('lab', '', 'POST', { title: searchTerm + ' LAB 확정' })
  ).data;
  const labHidden = (
    await request('lab', '', 'POST', { title: searchTerm + ' LAB 미확정' })
  ).data;
  await db.execute("UPDATE document SET status='confirmed' WHERE id=?", [
    labSearch.id,
  ]);
  const searchPath =
    '?q=' + encodeURIComponent(searchTerm) + '&sort=title:asc&limit=20';
  const searchFirst = await request('staff', searchPath);
  assert.equal(searchFirst.status, 200);
  assert.equal(searchFirst.data.items.length, 20);
  assert.equal(searchFirst.data.items[0].id, searchDocs[0].id);
  assert.ok(
    searchFirst.data.items.every(
      (d) => d.department_key === 'service' && d.id !== searchDocs[20].id,
    ),
  );
  const searchSecond = await request(
    'staff',
    searchPath + '&cursor=' + encodeURIComponent(searchFirst.data.next_cursor),
  );
  assert.equal(searchSecond.data.items.length, 1);
  assert.equal(searchSecond.data.next_cursor, null);
  assert.equal(
    new Set(
      [...searchFirst.data.items, ...searchSecond.data.items].map((d) => d.id),
    ).size,
    21,
  );
  assert.equal(
    (
      await request(
        'staff',
        searchPath +
          '&status=confirmed&cursor=' +
          encodeURIComponent(searchFirst.data.next_cursor),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await request(
        'lead',
        searchPath +
          '&cursor=' +
          encodeURIComponent(searchFirst.data.next_cursor),
      )
    ).status,
    400,
  );
  assert.equal(
    (await request('staff', '?q=' + encodeURIComponent(bodyTerm))).data.items[0]
      .id,
    searchDocs[0].id,
  );
  assert.equal((await request('staff', '?q=%25_')).data.items.length, 1);
  assert.equal(
    (await request('staff', searchPath + '&starred=true')).data.items.length,
    1,
  );
  assert.equal(
    (await request('lead', searchPath + '&starred=true')).data.items.length,
    0,
  );
  assert.equal(
    (await request('staff', searchPath + '&department_key=lab')).data.items
      .length,
    0,
  );
  assert.equal(
    (await request('staff', searchPath + '&status=confirmed')).data.items
      .length,
    1,
  );
  assert.equal(
    (await request('staff', searchPath + '&kind=lab_report')).data.items.length,
    0,
  );
  const adminSearch = (await request('admin', searchPath)).data.items;
  assert.equal(adminSearch.length, 2);
  assert.ok(
    adminSearch.every((d) => d.status === 'confirmed' && d.id !== labHidden.id),
  );
  assert.equal(
    (await request('admin', searchPath + '&status=draft')).data.items.length,
    0,
  );
  assert.equal(
    (await request('admin', searchPath + '&department_key=lab')).data.items[0]
      .id,
    labSearch.id,
  );
  assert.equal((await request('staff', '?q=' + 'a'.repeat(201))).status, 400);
  const oldBody = await request('staff', '/' + searchDocs[1].id, 'PATCH', {
    version: 1,
    body: [{ type: 'paragraph', content: '교체전 검색텍스트' }],
  });
  await request('staff', '/' + searchDocs[1].id, 'PATCH', {
    version: oldBody.data.version,
    body: [{ type: 'paragraph', content: '교체후 검색텍스트' }],
  });
  assert.equal(
    (await request('staff', '?q=' + encodeURIComponent('교체전 검색텍스트')))
      .data.items.length,
    0,
  );
  assert.equal(
    (await request('staff', '?q=' + encodeURIComponent('교체후 검색텍스트')))
      .data.items[0].id,
    searchDocs[1].id,
  );
  console.log(
    'PASS: title/body/literal search, live body updates, permissions/deletion, filters, per-user stars and query-bound pagination.',
  );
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
    async function verifyPersonalUI(staffPage) {
      const title = '브라우저 즐겨찾기 삭제';
      const doc = (await request('staff', '', 'POST', { title })).data;
      const url = origin + '/documents/' + doc.id;
      await staffPage.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      const star = staffPage.getByRole('button', {
        name: '즐겨찾기',
        exact: true,
      });
      await star.waitFor();
      await staffPage.route('**/v2/documents/*/star', (route) =>
        route.request().method() === 'PUT'
          ? route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({
                code: 'SERVICE_UNAVAILABLE',
                message: '즐겨찾기 저장 오류',
                trace_id: 'test',
              }),
            })
          : route.continue(),
      );
      await star.click();
      await staffPage
        .getByText('즐겨찾기 저장 오류', { exact: true })
        .waitFor();
      assert.equal(await star.getAttribute('aria-pressed'), 'false');
      await staffPage.unroute('**/v2/documents/*/star');
      await star.click();
      await staffPage
        .getByRole('button', { name: '즐겨찾기 해제', exact: true })
        .waitFor();
      await staffPage.reload();
      await staffPage
        .getByRole('button', { name: '즐겨찾기 해제', exact: true })
        .waitFor();
      await staffPage.goto(origin + '/departments/service/board', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await staffPage
        .getByRole('button', { name: '즐겨찾기만 보기', exact: true })
        .click();
      await staffPage
        .getByRole('link', { name: title + ' 문서 열기', exact: true })
        .click();
      await staffPage
        .getByRole('button', { name: '즐겨찾기 해제', exact: true })
        .click();
      await staffPage
        .getByRole('button', { name: '즐겨찾기', exact: true })
        .waitFor();
      await staffPage.reload();
      assert.equal(
        await staffPage
          .getByRole('button', { name: '즐겨찾기', exact: true })
          .getAttribute('aria-pressed'),
        'false',
      );
      await staffPage
        .getByRole('button', { name: '즐겨찾기', exact: true })
        .click();
      await staffPage
        .getByRole('button', { name: '즐겨찾기 해제', exact: true })
        .waitFor();
      await staffPage.setViewportSize({ width: 390, height: 844 });
      assert.equal(
        await staffPage.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await staffPage
        .getByRole('button', { name: '문서 삭제', exact: true })
        .click();
      await staffPage
        .getByRole('dialog')
        .getByRole('button', { name: '취소', exact: true })
        .click();
      assert.equal((await request('staff', '/' + doc.id)).status, 200);
      await staffPage.route('**/v2/documents/' + doc.id, (route) =>
        route.request().method() === 'DELETE'
          ? route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({
                code: 'SERVICE_UNAVAILABLE',
                message: '문서 삭제 오류',
                trace_id: 'test',
              }),
            })
          : route.continue(),
      );
      await staffPage
        .getByRole('button', { name: '문서 삭제', exact: true })
        .click();
      await staffPage
        .getByRole('dialog')
        .getByRole('button', { name: '삭제', exact: true })
        .click();
      await staffPage
        .getByRole('dialog')
        .getByText('문서 삭제 오류', { exact: true })
        .waitFor();
      assert.equal((await request('staff', '/' + doc.id)).status, 200);
      await staffPage.unroute('**/v2/documents/' + doc.id);
      await staffPage
        .getByRole('dialog')
        .getByRole('button', { name: '삭제', exact: true })
        .click();
      await staffPage.waitForURL('**/departments/service/board');
      await staffPage
        .getByRole('link', { name: title + ' 문서 열기', exact: true })
        .waitFor({ state: 'hidden' });
      await staffPage.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await staffPage
        .getByText('문서를 열 수 없어요', { exact: true })
        .waitFor();
      const adminPage = await browser.newPage({
        viewport: { width: 1440, height: 1000 },
      });
      const errors = [];
      adminPage.on('pageerror', (e) => errors.push(e.message));
      await adminPage.goto(origin + '/login', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await adminPage.locator('[name=email]').fill('admin@example.com');
      await adminPage.locator('[name=password]').fill(password);
      await adminPage
        .getByRole('button', { name: '로그인', exact: true })
        .click();
      await adminPage.waitForURL((url) => !url.pathname.includes('login'));
      await adminPage.goto(origin + '/reports', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await adminPage
        .getByRole('button', { name: '즐겨찾기만 보기', exact: true })
        .click();
      await adminPage.getByText('Self approval', { exact: true }).click();
      await adminPage
        .getByRole('button', { name: '즐겨찾기 해제', exact: true })
        .waitFor();
      assert.equal(
        await adminPage
          .getByRole('button', { name: '문서 삭제', exact: true })
          .count(),
        0,
      );
      assert.deepEqual(errors, []);
      console.log(
        'PASS: Chrome favorite error recovery, add/remove/reload and board/admin filters, delete cancellation/error/retry, inaccessible deleted detail and mobile layout.',
      );
    }
    async function verifyCommentUI(leadPage, staffPage, documentUrl) {
      await leadPage.goto(documentUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      const leadComments = leadPage.getByRole('region', {
        name: '댓글',
        exact: true,
      });
      await leadComments
        .getByLabel('새 댓글', { exact: true })
        .fill('브라우저 댓글');
      await leadPage.route('**/v2/documents/*/comments', (route) =>
        route.request().method() === 'POST'
          ? route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({
                code: 'SERVICE_UNAVAILABLE',
                message: '댓글 저장 오류',
                trace_id: 'test',
              }),
            })
          : route.continue(),
      );
      await leadComments
        .getByRole('button', { name: '댓글 등록', exact: true })
        .click();
      await leadComments.getByText('댓글 저장 오류', { exact: true }).waitFor();
      assert.equal(
        await leadComments.getByLabel('새 댓글', { exact: true }).inputValue(),
        '브라우저 댓글',
      );
      await leadPage.unroute('**/v2/documents/*/comments');
      await leadComments
        .getByRole('button', { name: '댓글 등록', exact: true })
        .click();
      const parentRow = leadComments
        .getByRole('listitem')
        .filter({ has: leadPage.getByText('브라우저 댓글', { exact: true }) });
      await parentRow.waitFor();
      await parentRow
        .getByRole('button', { name: '수정', exact: true })
        .click();
      await leadComments
        .getByLabel('댓글 수정 내용', { exact: true })
        .fill('브라우저 수정 댓글');
      await leadComments
        .getByRole('button', { name: '수정 저장', exact: true })
        .click();
      await leadComments
        .getByText('브라우저 수정 댓글', { exact: true })
        .waitFor();
      await staffPage.goto(documentUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      const staffComments = staffPage.getByRole('region', {
        name: '댓글',
        exact: true,
      });
      const staffParent = staffComments.getByRole('listitem').filter({
        has: staffPage.getByText('브라우저 수정 댓글', { exact: true }),
      });
      await staffParent.waitFor();
      assert.equal(
        await staffParent
          .getByRole('button', { name: '수정', exact: true })
          .count(),
        0,
      );
      await staffParent
        .getByRole('button', { name: '답글 작성', exact: true })
        .click();
      await staffParent
        .getByLabel('답글 내용', { exact: true })
        .fill('브라우저 답글');
      await staffParent
        .getByRole('button', { name: '답글 등록', exact: true })
        .click();
      await staffComments.getByText('브라우저 답글', { exact: true }).waitFor();
      await leadPage.reload();
      const ownParent = leadComments.getByRole('listitem').filter({
        has: leadPage.getByText('브라우저 수정 댓글', { exact: true }),
      });
      await ownParent
        .getByRole('button', { name: '삭제', exact: true })
        .click();
      await leadPage
        .getByRole('dialog')
        .getByRole('button', { name: '삭제', exact: true })
        .click();
      await leadPage.getByRole('dialog').waitFor({ state: 'hidden' });
      await leadComments
        .getByText('삭제된 댓글입니다.', { exact: true })
        .waitFor();
      await leadComments.getByText('브라우저 답글', { exact: true }).waitFor();
      await staffPage.reload();
      const ownReply = staffComments
        .getByRole('listitem')
        .filter({ has: staffPage.getByText('브라우저 답글', { exact: true }) });
      await ownReply.getByRole('button', { name: '삭제', exact: true }).click();
      await staffPage
        .getByRole('dialog')
        .getByRole('button', { name: '삭제', exact: true })
        .click();
      await staffPage.getByRole('dialog').waitFor({ state: 'hidden' });
      await staffComments
        .getByText('브라우저 답글', { exact: true })
        .waitFor({ state: 'hidden' });
      assert.equal(
        await staffComments
          .getByText('삭제된 댓글입니다.', { exact: true })
          .count(),
        0,
      );
      assert.equal(
        await leadPage.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      console.log(
        'PASS: Chrome comment failure/input preservation, create/edit, author reply, parent deletion preserving reply, reply deletion and mobile layout.',
      );
    }
    if (process.env.DOCUMENT_TEST_FOCUS === 'search') {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(origin + '/login', {
        waitUntil: 'domcontentloaded',
        timeout: 180000,
      });
      await page.locator('[name=email]').fill('staff@example.com');
      await page.locator('[name=password]').fill(password);
      await page.getByRole('button', { name: '로그인', exact: true }).click();
      await page.waitForURL((url) => !url.pathname.includes('login'));
      await page.goto(
        origin +
          '/search?q=' +
          encodeURIComponent(searchTerm) +
          '&sort=title:asc',
        { waitUntil: 'domcontentloaded', timeout: 180000 },
      );
      const list = page.getByRole('list', { name: '문서 검색 결과' });
      await list.getByRole('link').first().waitFor();
      assert.equal(await list.getByRole('link').count(), 20);
      await page
        .getByRole('button', { name: '검색 결과 더 보기', exact: true })
        .click();
      await list
        .getByRole('link', { name: searchTerm + ' 21 문서 열기', exact: true })
        .waitFor();
      assert.equal(await list.getByRole('link').count(), 21);
      await list.getByRole('link').first().click();
      await page.waitForURL('**/documents/' + searchDocs[0].id);
      await page.goBack();
      await page
        .getByRole('heading', { name: '문서 검색', exact: true })
        .waitFor();
      await page
        .getByRole('button', { name: '즐겨찾기만', exact: true })
        .click();
      await page.waitForURL(
        (url) => url.searchParams.get('starred') === 'true',
      );
      await list.getByRole('link').first().waitFor();
      assert.equal(await list.getByRole('link').count(), 1);
      await page.reload();
      await list.getByRole('link').first().waitFor();
      assert.equal(
        await page
          .getByRole('button', { name: '즐겨찾기만', exact: true })
          .getAttribute('aria-pressed'),
        'true',
      );
      await page
        .getByRole('button', { name: '필터 초기화', exact: true })
        .click();
      await page.waitForURL((url) => !url.searchParams.has('starred'));
      const input = page.getByRole('searchbox', { name: '문서 검색어' });
      await input.fill(bodyTerm);
      await page.getByRole('button', { name: '검색', exact: true }).click();
      await page.waitForURL((url) => url.searchParams.get('q') === bodyTerm);
      await list.getByRole('link').first().waitFor();
      assert.equal(await list.getByRole('link').count(), 1);
      await page.route('**/v2/documents?*', (route) =>
        route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'SERVICE_UNAVAILABLE',
            message: '검색 서버 오류',
            trace_id: 'test',
          }),
        }),
      );
      await input.fill(searchTerm + ' 없는결과');
      await page.getByRole('button', { name: '검색', exact: true }).click();
      await page
        .getByRole('alert')
        .filter({ hasText: '검색 서버 오류' })
        .waitFor();
      assert.equal(await input.inputValue(), searchTerm + ' 없는결과');
      await page.unroute('**/v2/documents?*');
      await page
        .getByRole('button', { name: '검색 다시 시도', exact: true })
        .click();
      await page
        .getByText('검색 결과가 없어요. 다른 검색어나 필터를 사용해 보세요.', {
          exact: true,
        })
        .waitFor();
      await page.goBack();
      await list.getByRole('link').first().waitFor();
      assert.equal(await input.inputValue(), bodyTerm);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      const adminPage = await browser.newPage({
        viewport: { width: 1440, height: 1000 },
      });
      await adminPage.goto(origin + '/login', {
        waitUntil: 'domcontentloaded',
        timeout: 180000,
      });
      await adminPage.locator('[name=email]').fill('admin@example.com');
      await adminPage.locator('[name=password]').fill(password);
      await adminPage
        .getByRole('button', { name: '로그인', exact: true })
        .click();
      await adminPage.waitForURL((url) => !url.pathname.includes('login'));
      await adminPage.goto(
        origin + '/search?q=' + encodeURIComponent(searchTerm),
        { waitUntil: 'domcontentloaded', timeout: 180000 },
      );
      const adminList = adminPage.getByRole('list', { name: '문서 검색 결과' });
      await adminList.getByRole('link').first().waitFor();
      assert.equal(await adminList.getByRole('link').count(), 2);
      await adminPage.getByRole('combobox', { name: '검색 부서' }).click();
      await adminPage
        .getByRole('option', { name: 'LAB팀', exact: true })
        .click();
      await adminPage.waitForURL(
        (url) => url.searchParams.get('department_key') === 'lab',
      );
      await adminList.getByRole('link').first().waitFor();
      assert.equal(await adminList.getByRole('link').count(), 1);
      assert.deepEqual(errors, []);
      console.log(
        'PASS: Chrome document search pagination/detail/back, body match, favorite/URL persistence, error retry, empty state, mobile and admin department permissions.',
      );
    } else if (process.env.DOCUMENT_TEST_FOCUS === 'profile') {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (message) => {
        if (
          message.type() === 'error' &&
          message.text().includes('Encountered two children')
        )
          errors.push(message.text());
      });
      await page.goto(origin + '/login', {
        waitUntil: 'domcontentloaded',
        timeout: 180000,
      });
      await page.locator('[name=email]').fill('staff@example.com');
      await page.locator('[name=password]').fill(password);
      await page.getByRole('button', { name: '로그인', exact: true }).click();
      await page.waitForURL((url) => !url.pathname.includes('login'));
      await page.goto(origin + '/account/settings', {
        waitUntil: 'domcontentloaded',
        timeout: 180000,
      });
      const name = page.getByLabel('표시 이름', { exact: true });
      const email = page.getByLabel('연락 이메일', { exact: true });
      const intro = page.getByLabel('한 줄 소개', { exact: true });
      await name.fill('브라우저 표시 이름');
      await email.fill('profile@example.com');
      await intro.fill('브라우저 소개');
      await page.route('**/v2/me/profile', (route) =>
        route.request().method() === 'PATCH'
          ? route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({
                code: 'SERVICE_UNAVAILABLE',
                message: '프로필 저장 오류',
                trace_id: 'test',
              }),
            })
          : route.continue(),
      );
      await page
        .getByRole('button', { name: '프로필 저장', exact: true })
        .click();
      await page
        .getByRole('alert')
        .filter({ hasText: '프로필 저장 오류' })
        .waitFor();
      assert.equal(await name.inputValue(), '브라우저 표시 이름');
      assert.equal(await email.inputValue(), 'profile@example.com');
      await page.unroute('**/v2/me/profile');
      await page
        .getByRole('button', { name: '프로필 저장', exact: true })
        .click();
      await page.getByText('프로필을 저장했어요.', { exact: true }).waitFor();
      await page.reload();
      await name.waitFor();
      assert.equal(await name.inputValue(), '브라우저 표시 이름');
      assert.equal(await intro.inputValue(), '브라우저 소개');
      await email.fill('');
      await page
        .getByRole('button', { name: '프로필 저장', exact: true })
        .click();
      await page.getByText('프로필을 저장했어요.', { exact: true }).waitFor();
      assert.equal((await profile('staff')).data.contact_email, null);
      await name.fill('취소할 이름');
      await page
        .getByRole('button', { name: '프로필 변경 취소', exact: true })
        .click();
      assert.equal(await name.inputValue(), '브라우저 표시 이름');
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page.route('**/v2/me/profile', (route) =>
        route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'SERVICE_UNAVAILABLE',
            message: '프로필 조회 오류',
            trace_id: 'test',
          }),
        }),
      );
      await page.reload();
      await page
        .getByRole('alert')
        .filter({ hasText: '프로필 조회 오류' })
        .waitFor();
      await page.unroute('**/v2/me/profile');
      await page
        .getByRole('button', { name: '프로필 다시 불러오기', exact: true })
        .click();
      await name.waitFor();
      assert.equal(await name.inputValue(), '브라우저 표시 이름');
      assert.deepEqual(errors, []);
      console.log(
        'PASS: Chrome profile save failure preservation/retry, reload, email clearing, cancel, load recovery and mobile.',
      );
    } else if (process.env.DOCUMENT_TEST_FOCUS === 'preferences') {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(origin + '/login', {
        waitUntil: 'domcontentloaded',
        timeout: 180000,
      });
      await page.locator('[name=email]').fill('staff@example.com');
      await page.locator('[name=password]').fill(password);
      await page.getByRole('button', { name: '로그인', exact: true }).click();
      await page.waitForURL((url) => !url.pathname.includes('login'));
      await page.goto(origin + '/account/settings', {
        waitUntil: 'domcontentloaded',
        timeout: 180000,
      });
      const comments = page.getByRole('switch', {
        name: '댓글 알림',
        exact: true,
      });
      await comments.waitFor();
      assert.equal(await comments.getAttribute('aria-checked'), 'true');
      await comments.click();
      await page.route('**/v2/me/notification-preferences', (route) =>
        route.request().method() === 'PUT'
          ? route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({
                code: 'SERVICE_UNAVAILABLE',
                message: '설정 저장 오류',
                trace_id: 'test',
              }),
            })
          : route.continue(),
      );
      await page
        .getByRole('button', { name: '알림 설정 저장', exact: true })
        .click();
      await page
        .getByRole('alert')
        .filter({ hasText: '설정 저장 오류' })
        .waitFor();
      assert.equal(await comments.getAttribute('aria-checked'), 'false');
      await page.unroute('**/v2/me/notification-preferences');
      await page
        .getByRole('button', { name: '알림 설정 저장', exact: true })
        .click();
      await page
        .getByText('알림 설정을 저장했어요.', { exact: true })
        .waitFor();
      await page.reload();
      await comments.waitFor();
      assert.equal(await comments.getAttribute('aria-checked'), 'false');
      await comments.click();
      await page
        .getByRole('button', { name: '변경 취소', exact: true })
        .click();
      assert.equal(await comments.getAttribute('aria-checked'), 'false');
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page.route('**/v2/me/notification-preferences', (route) =>
        route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'SERVICE_UNAVAILABLE',
            message: '설정 조회 오류',
            trace_id: 'test',
          }),
        }),
      );
      await page.reload();
      await page
        .getByRole('alert')
        .filter({ hasText: '설정 조회 오류' })
        .waitFor();
      await page.unroute('**/v2/me/notification-preferences');
      await page
        .getByRole('button', { name: '설정 다시 불러오기', exact: true })
        .click();
      await comments.waitFor();
      assert.equal(await comments.getAttribute('aria-checked'), 'false');
      assert.deepEqual(errors, []);
      console.log(
        'PASS: Chrome notification settings failure preservation/retry, reload persistence, cancel, fetch recovery and mobile.',
      );
    } else if (process.env.DOCUMENT_TEST_FOCUS === 'library') {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 1000 },
      });
      page.setDefaultTimeout(60000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(origin + '/login', {
        waitUntil: 'domcontentloaded',
        timeout: 180000,
      });
      await page.locator('[name=email]').fill('staff@example.com');
      await page.locator('[name=password]').fill(password);
      await page.getByRole('button', { name: '로그인', exact: true }).click();
      await page.waitForURL((url) => !url.pathname.includes('login'));
      await page.goto(origin + '/departments/service/documents/templates', {
        waitUntil: 'domcontentloaded',
        timeout: 180000,
      });
      await page
        .getByRole('heading', { name: '템플릿 라이브러리', exact: true })
        .waitFor();
      await page
        .getByRole('button', { name: '새 템플릿', exact: true })
        .click();
      await page
        .getByLabel('양식 이름 *', { exact: true })
        .fill('브라우저 저장 양식');
      const save = page.getByRole('button', {
        name: '템플릿 저장',
        exact: true,
      });
      await page.route('**/v2/library-items', (route) =>
        route.request().method() === 'POST'
          ? route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({
                code: 'SERVICE_UNAVAILABLE',
                message: '저장 연결 오류',
                trace_id: 'test',
              }),
            })
          : route.continue(),
      );
      await save.click();
      await page
        .getByRole('alert')
        .filter({ hasText: '저장 연결 오류' })
        .waitFor();
      assert.equal(
        await page.getByLabel('양식 이름 *', { exact: true }).inputValue(),
        '브라우저 저장 양식',
      );
      await page.unroute('**/v2/library-items');
      await save.click();
      await page
        .getByRole('heading', { name: '브라우저 저장 양식', exact: true })
        .waitFor();
      await page
        .getByRole('button', { name: '즐겨찾기 추가', exact: true })
        .click();
      await page
        .getByRole('button', { name: '즐겨찾기 해제', exact: true })
        .waitFor();
      await page
        .getByRole('button', { name: '양식 수정', exact: true })
        .click();
      await page
        .getByLabel('양식 이름 *', { exact: true })
        .fill('브라우저 수정 양식');
      await save.click();
      await page
        .getByRole('heading', { name: '브라우저 수정 양식', exact: true })
        .waitFor();
      await page
        .getByRole('button', { name: '이 양식으로 시작', exact: true })
        .click();
      await page.waitForURL(/\/documents\/[0-9a-f-]+$/);
      await page.getByRole('button', { name: '수정', exact: true }).click();
      await page
        .getByRole('button', { name: '블록 라이브러리', exact: true })
        .click();
      await page
        .getByRole('button')
        .filter({ hasText: 'KPI 카드' })
        .first()
        .click();
      await page
        .getByRole('button', { name: '문서에 블록 추가', exact: true })
        .click();
      await page.getByText('1,240명', { exact: true }).first().waitFor();
      assert.deepEqual(
        (await page.getByRole('alert').allTextContents()).filter((text) =>
          text.trim(),
        ),
        [],
      );
      const savedLibraryDoc = page.waitForResponse(
        (response) =>
          response.request().method() === 'PATCH' &&
          response.url().includes('/v2/documents/'),
      );
      await page.getByRole('button', { name: '저장', exact: true }).click();
      const savedLibraryResponse = await savedLibraryDoc;
      assert.equal(savedLibraryResponse.status(), 200);
      assert.ok(
        JSON.stringify((await savedLibraryResponse.json()).body).includes(
          '1,240명',
        ),
      );
      await page.getByRole('status').filter({ hasText: '저장됨' }).waitFor();
      await page.reload();
      await page.getByText('1,240명', { exact: true }).first().waitFor();
      await page.goto(origin + '/departments/service/documents/templates', {
        waitUntil: 'domcontentloaded',
        timeout: 180000,
      });
      await page
        .getByRole('button')
        .filter({ hasText: '브라우저 수정 양식' })
        .first()
        .click();
      await page
        .getByRole('button', { name: '즐겨찾기 해제', exact: true })
        .waitFor();
      await page.setViewportSize({ width: 390, height: 844 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      page.once('dialog', (dialog) => dialog.accept());
      await page
        .getByRole('button', { name: '양식 삭제', exact: true })
        .click();
      await page
        .getByRole('heading', { name: '브라우저 수정 양식', exact: true })
        .waitFor({ state: 'hidden' });
      assert.deepEqual(errors, []);
      console.log(
        'PASS: Chrome library create/failure preservation/edit/favorite persistence/template document/block insertion/delete/mobile.',
      );
    } else if (process.env.DOCUMENT_TEST_FOCUS === 'personal') {
      const staffPage = await browser.newPage({
        viewport: { width: 1440, height: 1000 },
      });
      const errors = [];
      staffPage.on('pageerror', (e) => errors.push(e.message));
      await staffPage.goto(origin + '/login', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await staffPage.locator('[name=email]').fill('staff@example.com');
      await staffPage.locator('[name=password]').fill(password);
      await staffPage
        .getByRole('button', { name: '로그인', exact: true })
        .click();
      await staffPage.waitForURL((url) => !url.pathname.includes('login'));
      await verifyPersonalUI(staffPage);
      assert.deepEqual(errors, []);
    } else if (process.env.DOCUMENT_TEST_FOCUS === 'comments') {
      const focusedErrors = [];
      const leadPage = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      const staffPage = await browser.newPage({
        viewport: { width: 1440, height: 1000 },
      });
      for (const [page, name] of [
        [leadPage, 'lead'],
        [staffPage, 'staff'],
      ]) {
        page.on('pageerror', (error) => focusedErrors.push(error.message));
        await page.goto(origin + '/login', {
          waitUntil: 'domcontentloaded',
          timeout: 60000,
        });
        await page.locator('[name=email]').fill(name + '@example.com');
        await page.locator('[name=password]').fill(password);
        await page.getByRole('button', { name: '로그인', exact: true }).click();
        await page.waitForURL((url) => !url.pathname.includes('login'));
      }
      await verifyCommentUI(
        leadPage,
        staffPage,
        origin + '/documents/' + commentDoc.id,
      );
      assert.deepEqual(focusedErrors, []);
    } else {
      const staffContext = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
      });
      const page = await staffContext.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(origin + '/login', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await page.locator('[name=email]').fill('staff@example.com');
      await page.locator('[name=password]').fill(password);
      await page.getByRole('button', { name: '로그인', exact: true }).click();
      await page.waitForURL((url) => !url.pathname.includes('login'));
      await page.goto(origin + '/departments/service/board', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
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
      const staffPage = await page.context().newPage();
      staffPage.on('pageerror', (e) => errors.push(e.message));
      await staffPage.goto(documentUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await staffPage
        .getByRole('button', { name: '검토 요청', exact: true })
        .click();
      await staffPage
        .getByRole('dialog')
        .getByRole('button', { name: '검토 요청', exact: true })
        .click();
      await staffPage.getByRole('dialog').waitFor({ state: 'hidden' });
      assert.equal(
        await staffPage
          .getByRole('button', { name: '승인', exact: true })
          .count(),
        0,
      );
      assert.equal(
        await staffPage
          .getByRole('button', { name: '수정', exact: true })
          .count(),
        0,
      );
      const leadPage = await browser.newPage({
        viewport: { width: 390, height: 844 },
      });
      leadPage.on('pageerror', (e) => errors.push(e.message));
      await leadPage.goto(origin + '/login', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await leadPage.locator('[name=email]').fill('lead@example.com');
      await leadPage.locator('[name=password]').fill(password);
      await leadPage
        .getByRole('button', { name: '로그인', exact: true })
        .click();
      await leadPage.waitForURL((url) => !url.pathname.includes('login'));
      await leadPage.goto(documentUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await leadPage.getByRole('button', { name: '반려', exact: true }).click();
      const rejectDialog = leadPage.getByRole('dialog');
      await rejectDialog
        .getByRole('button', { name: '반려', exact: true })
        .click();
      await rejectDialog.getByRole('alert').waitFor();
      await rejectDialog.getByLabel('반려 사유').fill('자료를 보완해 주세요');
      await leadPage.route('**/v2/documents/*/reject', (route) =>
        route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'IDENTITY_UNAVAILABLE',
            message: '잠시 후 다시 시도해 주세요.',
            trace_id: 'test',
          }),
        }),
      );
      await rejectDialog
        .getByRole('button', { name: '반려', exact: true })
        .click();
      await rejectDialog
        .getByText('잠시 후 다시 시도해 주세요.', { exact: true })
        .waitFor();
      assert.equal(
        await rejectDialog.getByLabel('반려 사유').inputValue(),
        '자료를 보완해 주세요',
      );
      await leadPage.unroute('**/v2/documents/*/reject');
      await rejectDialog
        .getByRole('button', { name: '반려', exact: true })
        .click();
      await rejectDialog.waitFor({ state: 'hidden' });
      await leadPage
        .getByText('반려 사유: 자료를 보완해 주세요', { exact: true })
        .waitFor();
      assert.equal(
        await leadPage.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await staffPage.reload();
      await staffPage
        .getByRole('button', { name: '검토 요청', exact: true })
        .click();
      await staffPage
        .getByRole('dialog')
        .getByRole('button', { name: '검토 요청', exact: true })
        .click();
      await staffPage.getByRole('dialog').waitFor({ state: 'hidden' });
      await leadPage.reload();
      await leadPage.getByRole('button', { name: '승인', exact: true }).click();
      await leadPage
        .getByRole('dialog')
        .getByRole('button', { name: '승인', exact: true })
        .click();
      await leadPage.getByRole('dialog').waitFor({ state: 'hidden' });
      await leadPage.reload();
      await leadPage
        .getByRole('heading', { name: '다른 사용자 변경', exact: true })
        .waitFor();
      assert.equal(
        await leadPage
          .getByRole('button', { name: '승인', exact: true })
          .count(),
        0,
      );
      assert.equal(
        (await request('staff', '/' + documentId)).data.status,
        'confirmed',
      );
      console.log(
        'PASS: Chrome staff request, lead rejection validation/retry/input preservation, resubmission, approval/reload and mobile layout.',
      );
      const historyRegion = leadPage.getByRole('region', {
        name: '상태 이력',
        exact: true,
      });
      await historyRegion
        .getByText('자료를 보완해 주세요', { exact: true })
        .waitFor();
      assert.equal(await historyRegion.getByRole('listitem').count(), 4);
      for (let i = 0; i < 21; i++)
        await db.execute(
          "INSERT INTO comment(document_id,author_user_id,author_name,text,comment_type) VALUES (?,?,'직원',?,'general')",
          [documentId, users.staff, '조회 댓글 ' + i],
        );
      await leadPage.reload();
      const commentRegion = leadPage.getByRole('region', {
        name: '댓글',
        exact: true,
      });
      await commentRegion.getByText('조회 댓글 20', { exact: true }).waitFor();
      assert.equal(await commentRegion.getByRole('listitem').count(), 20);
      await commentRegion
        .getByRole('button', { name: '더 보기', exact: true })
        .click();
      await commentRegion
        .getByText('자료를 보완해 주세요', { exact: true })
        .waitFor();
      assert.equal(await commentRegion.getByRole('listitem').count(), 22);
      assert.equal(
        await leadPage.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await staffPage.goto(origin + '/notifications', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await staffPage
        .getByRole('list', { name: '알림 목록' })
        .getByRole('link', { name: '다른 사용자 변경', exact: true })
        .first()
        .waitFor();
      const readResponse = staffPage.waitForResponse(
        (r) => r.url().endsWith('/read') && r.request().method() === 'POST',
      );
      await staffPage
        .getByRole('button', {
          name: '읽음 표시: 다른 사용자 변경',
          exact: true,
        })
        .first()
        .click();
      assert.equal((await readResponse).status(), 204);
      await staffPage
        .getByText('읽음으로 표시했어요.', { exact: true })
        .waitFor();
      await staffPage
        .getByRole('button', { name: '모두 읽음으로 표시', exact: true })
        .click();
      await staffPage.getByText('안 읽은 알림 0건', { exact: true }).waitFor();
      await staffPage.reload();
      await staffPage.getByText('안 읽은 알림 0건', { exact: true }).waitFor();
      await staffPage
        .getByRole('button', { name: '안 읽음', exact: true })
        .click();
      await staffPage.getByText('알림이 없어요.', { exact: true }).waitFor();
      await staffPage
        .getByRole('button', { name: '알림', exact: true })
        .click();
      const notificationPanel = staffPage.getByRole('region', {
        name: '알림',
        exact: true,
      });
      await notificationPanel
        .getByText('읽지 않음 0', { exact: true })
        .waitFor();
      await notificationPanel
        .getByRole('link', { name: '다른 사용자 변경', exact: true })
        .first()
        .waitFor();
      await staffPage
        .getByRole('button', { name: '알림 패널 닫기', exact: true })
        .click();
      await staffPage.route('**/v2/notifications?*', (route) =>
        route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'SERVICE_UNAVAILABLE',
            message: '조회 서버 오류',
            trace_id: 'test',
          }),
        }),
      );
      await staffPage.reload();
      await staffPage.getByText('조회 서버 오류', { exact: true }).waitFor();
      await staffPage.unroute('**/v2/notifications?*');
      await staffPage
        .getByRole('button', { name: '다시 불러오기', exact: true })
        .click();
      await staffPage.getByText('안 읽은 알림 0건', { exact: true }).waitFor();
      console.log(
        'PASS: Chrome history, paginated comments, mobile layout, notifications, read persistence, unread filter, tool panel cache and error recovery.',
      );
      await verifyCommentUI(leadPage, staffPage, documentUrl);
      await verifyPersonalUI(staffPage);
      assert.deepEqual(errors, []);
      console.log(
        'PASS: Chrome login, create, edit, save, reload and conflict draft preservation.',
      );
    }
  }
  await checkInternalApi({
    db,
    dbPort,
    dbPassword,
    users,
    request,
    identityInternalUrl: 'http://127.0.0.1:' + internalPort,
    documentBase,
  });
  await db.execute(
    'UPDATE identity_auth_test.app_user SET must_change_password=1 WHERE id=?',
    [users.staff],
  );
  assert.equal((await request('staff')).data.code, 'PASSWORD_CHANGE_REQUIRED');
  assert.equal((await profile('staff', { intro: 'blocked' })).status, 403);
  await db.execute(
    'UPDATE identity_auth_test.app_user SET is_active=0 WHERE id=?',
    [users.lab],
  );
  assert.equal((await request('lab')).status, 401);
  assert.equal((await profile('lab')).status, 401);
  const [beforeRetirement] = await db.execute(
    'SELECT id,updated_at,version FROM document WHERE author_user_id=? ORDER BY id',
    [users.staff],
  );
  assert.ok(beforeRetirement.length);
  await db.execute(
    "UPDATE identity_auth_test.app_user SET is_active=0,deleted_at=UTC_TIMESTAMP(3),name='퇴사한 사용자',login_id=CONCAT('retired:',id),password_hash='' WHERE id=?",
    [users.staff],
  );
  const sync = new RetiredUsersSync({ db });
  await sync.syncPage('http://127.0.0.1:' + internalPort);
  const [afterRetirement] = await db.execute(
    "SELECT id,updated_at,version FROM document WHERE author_user_id=? AND author_name='퇴사한 사용자' ORDER BY id",
    [users.staff],
  );
  assert.deepEqual(afterRetirement, beforeRetirement);
  for (const [table, owner, name] of [
    ['comment', 'author_user_id', 'author_name'],
    ['document_status_history', 'actor_user_id', 'actor_name'],
  ]) {
    const [remaining] = await db.execute(
      `SELECT id FROM ${table} WHERE ${owner}=? AND ${name}<>'퇴사한 사용자'`,
      [users.staff],
    );
    assert.equal(remaining.length, 0);
  }
  await new Promise((resolve) => {
    server.once('exit', resolve);
    server.kill('SIGTERM');
  });
  assert.equal((await request('lead')).status, 503);
  console.log(
    'PASS: real MySQL + Identity + Document CRUD, CSRF, reference validation, department/admin permissions, version conflict, outbox atomicity, pagination, disabled account and fail-closed authentication.',
  );
} catch (error) {
  failed = true;
  console.error(
    'Integration failed:',
    error instanceof Error
      ? error.message.replaceAll(dbPassword, '[redacted]')
      : 'unknown error',
  );
  throw error;
} finally {
  if (browser) await browser.close();
  for (const child of [web, documentServer, server])
    if (child && child.exitCode === null && child.signalCode === null) {
      const stopped = new Promise((resolve) => child.once('exit', resolve));
      child.kill('SIGTERM');
      await stopped;
    }
  if (db) await db.end();
  if (started) {
    try {
      await exec('docker', ['stop', container], { timeout: 60000 });
    } catch (error) {
      if (!failed) throw error;
      console.error('Test container cleanup failed: ' + container);
    }
  }
}
