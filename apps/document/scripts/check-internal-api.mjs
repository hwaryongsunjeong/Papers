import assert from 'node:assert/strict';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import {
  indexContentSchema,
  indexDocumentsResponseSchema,
  readableDocumentsResponseSchema,
  omokiAccessResponseSchema,
} from '@papers/schemas';
const run = promisify(execFile);
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function freePort() {
  const s = createServer();
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const p = s.address().port;
  await new Promise((r) => s.close(r));
  return p;
}
async function ready(probe) {
  for (let i = 0; i < 60; i++) {
    try {
      if (await probe()) return;
    } catch {}
    await delay(500);
  }
  throw new Error('Internal integration readiness timeout');
}
export async function checkInternalApi({
  db,
  dbPort,
  dbPassword,
  users,
  request,
  identityInternalUrl,
  documentBase,
}) {
  const indexKey = randomBytes(32).toString('hex'),
    ragKey = randomBytes(32).toString('hex');
  const port = await freePort(),
    base = `http://127.0.0.1:${port}`;
  await db.query("CREATE USER 'document_index_reader'@'%' IDENTIFIED BY ?", [
    dbPassword,
  ]);
  await db.query(
    "GRANT SELECT ON document_test.* TO 'document_index_reader'@'%'",
  );
  const server = spawn(process.execPath, ['dist/internal-main.js'], {
    cwd: new URL('../', import.meta.url),
    stdio: 'ignore',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DOCUMENT_INTERNAL_HOST: '127.0.0.1',
      DOCUMENT_INTERNAL_PORT: String(port),
      DOCUMENT_INDEXER_TOKEN: indexKey,
      DOCUMENT_RAG_TOKEN: ragKey,
      IDENTITY_INTERNAL_URL: identityInternalUrl,
      DOCUMENT_DB_HOST: '127.0.0.1',
      DOCUMENT_DB_PORT: String(dbPort),
      DOCUMENT_DB_NAME: 'document_test',
      DOCUMENT_DB_USER: 'document_index_reader',
      DOCUMENT_DB_PASSWORD: dbPassword,
    },
  });
  let qdrant;
  async function api(path, token = indexKey, body) {
    const response = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, data: await response.json() };
  }
  try {
    await ready(async () => (await api('/health')).status === 200);
    assert.equal((await api('/internal/v2/documents', '')).status, 401);
    assert.equal((await api('/internal/v2/documents', ragKey)).status, 401);
    assert.equal(
      (await fetch(documentBase + '/internal/v2/documents')).status,
      404,
    );
    assert.equal(
      (
        await fetch(documentBase + '/document/access/check-many', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        })
      ).status,
      404,
    );
    const make = async (name, title, text) => {
      const r = await request(name, '', 'POST', {
        title,
        body: [
          { type: 'paragraph', content: [{ type: 'text', text, styles: {} }] },
        ],
      });
      assert.equal(r.status, 201);
      return r.data;
    };
    const draft = await make(
      'staff',
      'RAG 내부 API 검증',
      '실제 문서 본문: 겨울 수학 수업은 분수 연습으로 시작합니다.',
    );
    const lab = await make('lab', 'LAB 내부 검증', 'LAB 전용 모델 평가 본문');
    const confirmed = await make(
      'staff',
      'RAG 확정 문서',
      '승인된 전체 부서 문서',
    );
    let response = await request(
      'staff',
      `/${confirmed.id}/request-review`,
      'POST',
      { version: confirmed.version },
    );
    assert.equal(response.status, 200);
    response = await request('lead', `/${confirmed.id}/approve`, 'POST', {
      version: response.data.version,
    });
    assert.equal(response.status, 200);
    const erased = await make(
      'staff',
      'RAG 삭제 문서',
      '삭제하면 검색에서 없어져야 하는 본문',
    );
    const absent = randomUUID();
    const ids = [draft.id, lab.id, confirmed.id, erased.id, absent];
    const subject = (name) => ({
      id: users[name],
      role: name === 'admin' ? 'ADMIN' : name === 'lead' ? 'LEAD' : 'STAFF',
      department_key:
        name === 'admin' ? null : name === 'lab' ? 'lab' : 'service',
    });
    const readable = async (name) =>
      api('/internal/v2/documents/readable', ragKey, {
        user: subject(name),
        document_ids: ids,
      });
    assert.equal(
      (
        await api('/internal/v2/documents/readable', indexKey, {
          user: subject('staff'),
          document_ids: ids,
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await api('/internal/v2/documents/readable', ragKey, {
          user: { ...subject('staff'), role: 'ADMIN', department_key: null },
          document_ids: ids,
        })
      ).status,
      403,
    );
    for (const [name, expected] of [
      ['staff', [draft.id, confirmed.id, erased.id]],
      ['lead', [draft.id, confirmed.id, erased.id]],
      ['lab', [lab.id]],
      ['admin', [confirmed.id]],
    ]) {
      const r = await readable(name);
      assert.equal(r.status, 200);
      assert.deepEqual(
        readableDocumentsResponseSchema
          .parse(r.data)
          .readable.map((x) => x.id)
          .sort(),
        expected.sort(),
      );
    }
    const detail = indexContentSchema.parse(
      (await api(`/internal/v2/documents/${draft.id}/index-content`)).data,
    );
    const access = omokiAccessResponseSchema.parse(
      (
        await api('/document/access/check-many', ragKey, {
          auth: { request_id: 'test', user_id: users.staff },
          document_ids: ids,
        })
      ).data,
    );
    assert.equal(
      access.results[draft.id].content_hash,
      createHash('sha256').update(detail.text).digest('hex'),
    );
    assert.deepEqual(access.results[lab.id], { allowed: false });
    assert.deepEqual(access.results[absent], { allowed: false });
    const first = indexDocumentsResponseSchema.parse(
      (await api('/internal/v2/documents?limit=1&include_deleted=false')).data,
    );
    assert.ok(first.next_cursor);
    assert.equal(
      (
        await api(
          '/internal/v2/documents?include_deleted=true&cursor=' +
            encodeURIComponent(first.next_cursor),
        )
      ).status,
      400,
    );
    assert.equal((await api('/internal/v2/documents?cursor=bad')).status, 400);
    assert.equal((await api('/internal/v2/documents?limit=501')).status, 400);
    assert.equal(
      (
        await api(
          '/internal/v2/documents?include_deleted=true&includeDeleted=false',
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await api('/internal/v2/documents/readable', ragKey, {
          user: subject('staff'),
          document_ids: Array(51).fill(draft.id),
        })
      ).status,
      400,
    );
    const seen = new Set();
    let cursor = null;
    do {
      const r = await api(
        '/internal/v2/documents?includeDeleted=false&limit=17' +
          (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''),
      );
      assert.equal(r.status, 200);
      const page = indexDocumentsResponseSchema.parse(r.data);
      for (const row of page.items) {
        assert.ok(!seen.has(row.id));
        seen.add(row.id);
      }
      cursor = page.next_cursor;
    } while (cursor);
    assert.ok(seen.has(draft.id) && seen.has(lab.id));
    const future = await api(
      '/internal/v2/documents?updated_after=2099-01-01T00%3A00%3A00.000Z',
    );
    assert.deepEqual(future.data.items, []);
    await db.execute(
      'UPDATE identity_auth_test.app_user SET dept_key=? WHERE id=?',
      ['lab', users.staff],
    );
    assert.equal((await readable('staff')).status, 403);
    const moved = await api('/document/access/check-many', ragKey, {
      auth: { request_id: 'moved', user_id: users.staff },
      document_ids: ids,
    });
    assert.equal(moved.data.results[lab.id].allowed, true);
    assert.equal(moved.data.results[draft.id].allowed, false);
    await db.execute(
      "UPDATE identity_auth_test.app_user SET dept_key='service',is_active=0 WHERE id=?",
      [users.staff],
    );
    assert.equal((await readable('staff')).status, 403);
    await db.execute(
      'UPDATE identity_auth_test.app_user SET is_active=1 WHERE id=?',
      [users.staff],
    );
    console.log(
      'PASS: internal-only routes, scoped credentials, live Identity ACL/role spoofing/deactivation/department changes, absent isolation, signed pagination, hashes and batch limits',
    );
    if (process.env.DOCUMENT_TEST_OMOKI_PYTHON) {
      qdrant = 'papers-document-qdrant-' + randomBytes(5).toString('hex');
      await run(
        'docker',
        [
          'run',
          '-d',
          '--rm',
          '--name',
          qdrant,
          '-p',
          '127.0.0.1::6333',
          'qdrant/qdrant:v1.15.4',
        ],
        { timeout: 60000 },
      );
      const out = await run('docker', ['port', qdrant, '6333/tcp']);
      const qbase = 'http://127.0.0.1:' + out.stdout.trim().split(':').at(-1);
      await ready(async () => (await fetch(qbase + '/readyz')).ok);
      const env = {
        ...process.env,
        DOCUMENT_INTERNAL_URL: base,
        DOCUMENT_INDEXER_TOKEN: indexKey,
        DOCUMENT_RAG_TOKEN: ragKey,
        TEST_QDRANT_URL: qbase,
        TEST_DOCUMENT_IDS: JSON.stringify({
          draft: draft.id,
          lab: lab.id,
          confirmed: confirmed.id,
          erased: erased.id,
        }),
        TEST_USER_ID: users.staff,
        PYTHONDONTWRITEBYTECODE: '1',
      };
      const python = async (mode) => {
        const result = await run(
          process.env.DOCUMENT_TEST_OMOKI_PYTHON,
          [
            fileURLToPath(new URL('./check-omoki-index.py', import.meta.url)),
            mode,
          ],
          { env, timeout: 120000 },
        );
        console.log(result.stdout.trim());
      };
      await python('initial');
      const edited = await request('staff', '/' + draft.id, 'PATCH', {
        version: draft.version,
        body: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: '변경된 실제 본문: 수학 수업 자료가 갱신되었습니다.',
                styles: {},
              },
            ],
          },
        ],
      });
      assert.equal(edited.status, 200);
      assert.equal(
        (await request('staff', '/' + erased.id, 'DELETE')).status,
        204,
      );
      const deleted = indexContentSchema.parse(
        (await api(`/internal/v2/documents/${erased.id}/index-content`)).data,
      );
      assert.equal(deleted.deleted, true);
      assert.equal(deleted.text, '');
      assert.ok(
        !readableDocumentsResponseSchema
          .parse((await readable('staff')).data)
          .readable.some((row) => row.id === erased.id),
      );
      await python('changed');
    }
    // Fail closed when the authoritative Identity endpoint is unavailable.
    const unavailable = createServer();
    await new Promise((r) => unavailable.listen(0, '127.0.0.1', r));
    const unused = unavailable.address().port;
    await new Promise((r) => unavailable.close(r));
    const badPort = await freePort();
    const bad = spawn(process.execPath, ['dist/internal-main.js'], {
      cwd: new URL('../', import.meta.url),
      stdio: 'ignore',
      env: {
        ...process.env,
        DOCUMENT_INDEXER_TOKEN: indexKey,
        DOCUMENT_RAG_TOKEN: ragKey,
        DOCUMENT_INTERNAL_HOST: '127.0.0.1',
        DOCUMENT_INTERNAL_PORT: String(badPort),
        IDENTITY_INTERNAL_URL: `http://127.0.0.1:${unused}`,
        DOCUMENT_DB_HOST: '127.0.0.1',
        DOCUMENT_DB_PORT: String(dbPort),
        DOCUMENT_DB_NAME: 'document_test',
        DOCUMENT_DB_USER: 'document_index_reader',
        DOCUMENT_DB_PASSWORD: dbPassword,
      },
    });
    try {
      await ready(
        async () =>
          (
            await fetch(`http://127.0.0.1:${badPort}/health`, {
              headers: { Authorization: 'Bearer ' + indexKey },
            })
          ).ok,
      );
      const r = await fetch(
        `http://127.0.0.1:${badPort}/internal/v2/documents/readable`,
        {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + ragKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ user: subject('staff'), document_ids: ids }),
        },
      );
      assert.equal(r.status, 503);
    } finally {
      const done = new Promise((r) => bad.once('exit', r));
      bad.kill('SIGTERM');
      await done;
    }
    console.log(
      'PASS: Identity unavailable => no document authorization results',
    );
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      const done = new Promise((r) => server.once('exit', r));
      server.kill('SIGTERM');
      await done;
    }
    if (qdrant) await run('docker', ['stop', qdrant], { timeout: 60000 });
  }
}
