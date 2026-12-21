// Actual HTTP/Identity gateway. Default: memory SQL adapter. Set IMPROVEMENTS_TEST_DB=1
// with injected Document credentials to use isolated prefixed MySQL tables instead.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { database } from '@papers/server';
import { CourseImprovements } from '../dist/improvements/service.js';
import { ImprovementsController } from '../dist/improvements/controller.js';
import { IdentityV2 } from '../dist/v2/identity.js';
import { DocumentsV2 } from '../dist/v2/documents.js';
import { DocumentErrors } from '../dist/v2/module.js';
const real = process.env.IMPROVEMENTS_TEST_DB === '1';
const references = ['track1', 'track2'].flatMap((track) => [
  {
    entity_id: track,
    revision: 1,
    payload: {
      kind: 'track',
      track_id: track,
      title: '실제 형식 강좌 ' + track,
      category_id: 'math',
      category_name: '수학',
      difficulty: 'basic',
    },
  },
  {
    entity_id: 'video-' + track,
    revision: 1,
    payload: {
      kind: 'content',
      content_id: 'video-' + track,
      track_id: track,
      section_id: null,
      content_type: 'video',
      title: '영상 ' + track,
      difficulty: 'basic',
      position: 1,
      duration_sec: 60,
    },
  },
]);
let records = new Map(),
  tail = Promise.resolve();
const memory = {
  async execute(sql, args = []) {
    if (sql.includes('FROM document_lms_reference')) {
      let found = references.filter(
        (r) =>
          r.payload.kind ===
          (sql.includes("entity_kind='track'") ? 'track' : 'content'),
      );
      if (sql.includes('entity_id=?'))
        found = found.filter((r) => r.entity_id === args[0]);
      else if (sql.includes('$.track_id'))
        found = found.filter((r) => r.payload.track_id === args[0]);
      else if (sql.includes('entity_id>?'))
        found = found.filter((r) => r.entity_id > args[0]);
      return [
        structuredClone(
          found
            .sort((a, b) => a.entity_id.localeCompare(b.entity_id))
            .slice(0, Number(sql.match(/LIMIT (\d+)/)?.[1] ?? 9999)),
        ),
      ];
    }
    if (sql.startsWith('SELECT')) {
      let found = [...records.values()];
      if (sql.includes('author_user_id=?'))
        found = found.filter(
          (r) => r.author_user_id === args[0] && r.request_id === args[1],
        );
      else if (sql.includes('WHERE id=?'))
        found = found.filter(
          (r) =>
            r.id === args[0] &&
            (!sql.includes('track_id=?') || r.track_id === args[1]),
        );
      else {
        found = found.filter((r) => r.track_id === args[0]);
        if (sql.includes('action_date<?'))
          found = found.filter(
            (r) =>
              r.action_date < args[1] ||
              (r.action_date === args[2] && r.id < args[3]),
          );
      }
      if (sql.includes('deleted_at IS NULL'))
        found = found.filter((r) => !r.deleted_at);
      found.sort(
        (a, b) =>
          b.action_date.localeCompare(a.action_date) ||
          b.id.localeCompare(a.id),
      );
      return [
        structuredClone(
          found.slice(0, Number(sql.match(/LIMIT (\d+)/)?.[1] ?? 9999)),
        ),
      ];
    }
    if (sql.startsWith('INSERT')) {
      const [
        id,
        track_id,
        content_id,
        action,
        action_date,
        status,
        author_user_id,
        author_name,
        request_id,
        request_hash,
      ] = args;
      if (
        ![...records.values()].some(
          (r) =>
            r.author_user_id === author_user_id && r.request_id === request_id,
        )
      )
        records.set(id, {
          id,
          track_id,
          content_id,
          action,
          action_date,
          status,
          author_user_id,
          author_name,
          request_id,
          request_hash,
          version: 1,
          created_at: '2026-12-16 00:00:00.000',
          updated_at: '2026-12-16 00:00:00.000',
          deleted_at: null,
        });
    } else if (sql.startsWith('UPDATE')) {
      if (sql.includes('deleted_at=')) {
        const row = records.get(args[0]);
        row.deleted_at = '2026-12-16 00:01:00.000';
        row.version++;
      } else {
        const [action, action_date, content_id, status, id] = args;
        Object.assign(records.get(id), {
          action,
          action_date,
          content_id,
          status,
          version: records.get(id).version + 1,
        });
      }
    } else throw new Error('Unsupported SQL in test adapter');
    return [{ affectedRows: 1 }];
  },
  async getConnection() {
    let unlock, snapshot;
    return {
      execute: memory.execute,
      async beginTransaction() {
        const previous = tail;
        tail = new Promise((resolve) => {
          unlock = resolve;
        });
        await previous;
        snapshot = structuredClone(records);
      },
      async commit() {
        unlock();
      },
      async rollback() {
        records = snapshot;
        unlock();
      },
      release() {},
    };
  },
};
const prefix = 'test_' + randomUUID().replaceAll('-', '').slice(0, 10) + '_';
const names = ['document_lms_reference', 'course_improvement'],
  created = [];
const rewrite = (sql) =>
  sql.replace(
    /\b(document_lms_reference|course_improvement)\b/g,
    (n) => prefix + n,
  );
const wrap = (target) =>
  new Proxy(target, {
    get(obj, key) {
      if (key === 'execute' || key === 'query')
        return (sql, args) => obj[key](rewrite(sql), args);
      if (key === 'getConnection')
        return async () => wrap(await obj.getConnection());
      const v = obj[key];
      return typeof v === 'function' ? v.bind(obj) : v;
    },
  });
let source,
  db = memory,
  app,
  identity;
const users = Object.fromEntries(
  ['staff', 'other', 'lead', 'admin', 'lab', 'inactive'].map((name) => [
    name,
    {
      id: randomUUID(),
      name,
      login_id: name + '@example.test',
      role: name === 'admin' ? 'ADMIN' : name === 'lead' ? 'LEAD' : 'STAFF',
      department_key:
        name === 'admin' ? null : name === 'lab' ? 'lab' : 'service',
      is_active: name !== 'inactive',
      must_change_password: false,
      created_at: '2026-01-01T00:00:00Z',
      version: 1,
    },
  ]),
);
try {
  if (real) {
    source = database('document');
    db = wrap(source);
    for (const file of [
      '007_lms_reference.sql',
      '023_lms_reference_lifecycle.sql',
      '014_course_improvements.sql',
    ]) {
      const sql = await readFile(
        new URL('../migrations-v2/' + file, import.meta.url),
        'utf8',
      );
      for (const statement of sql
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)) {
        await db.query(statement);
        const name = statement.match(/CREATE TABLE ([a-z_]+)/)?.[1];
        if (name) created.push(name);
      }
    }
    for (const ref of references)
      await db.execute(
        'INSERT INTO document_lms_reference(entity_kind,entity_id,revision,payload,source_hash,occurred_at) VALUES(?,?,1,?,?,UTC_TIMESTAMP(3))',
        [
          ref.payload.kind,
          ref.entity_id,
          JSON.stringify(ref.payload),
          'x'.repeat(64),
        ],
      );
  }
  identity = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    const user = users[req.headers.cookie];
    if (!user) {
      res.writeHead(req.headers.cookie === 'unavailable' ? 503 : 401);
      res.end('{}');
      return;
    }
    res.end(JSON.stringify({ user, csrf_token: 'x'.repeat(32) }));
  });
  await new Promise((resolve) => identity.listen(0, '127.0.0.1', resolve));
  process.env.IDENTITY_URL = 'http://127.0.0.1:' + identity.address().port;
  process.env.WEB_ORIGIN = 'http://localhost:4311';
  class TestModule {}
  Module({
    controllers: [ImprovementsController],
    providers: [
      CourseImprovements,
      IdentityV2,
      { provide: DocumentsV2, useValue: { db } },
    ],
  })(TestModule);
  app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalFilters(new DocumentErrors());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  async function request(
    path,
    method = 'GET',
    body,
    who = 'staff',
    token = 'x'.repeat(32),
  ) {
    const res = await fetch(base + '/v2/learning/courses' + path, {
      method,
      headers: {
        cookie: who,
        origin: process.env.WEB_ORIGIN,
        'x-csrf-token': token,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: res.status,
      body: res.status === 204 ? null : await res.json(),
    };
  }
  for (const who of ['admin', 'lab', 'inactive'])
    assert.equal((await request('', 'GET', undefined, who)).status, 403);
  assert.equal((await request('', 'GET', undefined, '')).status, 401);
  assert.equal(
    (await request('', 'GET', undefined, 'unavailable')).status,
    503,
  );
  const first = await request('?limit=1');
  assert.equal(first.body.items.length, 1);
  assert.equal(first.body.next_cursor, 'track1');
  assert.equal(
    (await request('?after=track1')).body.items[0].track_id,
    'track2',
  );
  assert.equal((await request('/missing')).status, 404);
  assert.equal((await request('/track1')).body.contents.length, 1);
  const body = {
    request_id: randomUUID(),
    action: '자막 보완',
    action_date: '2026-12-16',
    content_id: 'video-track1',
    status: 'planned',
  };
  assert.equal(
    (await request('/track1/improvements', 'POST', body, 'staff', 'bad'))
      .status,
    403,
  );
  assert.equal(
    (
      await request('/track1/improvements', 'POST', {
        ...body,
        content_id: 'video-track2',
      })
    ).status,
    400,
  );
  const createdResults = await Promise.all([
    request('/track1/improvements', 'POST', body),
    request('/track1/improvements', 'POST', body),
  ]);
  for (const result of createdResults) assert.equal(result.status, 201);
  const saved = createdResults[0].body;
  assert.equal(saved.id, createdResults[1].body.id);
  assert.equal(
    (
      await request('/track1/improvements', 'POST', {
        ...body,
        action: '다른 입력',
      })
    ).status,
    409,
  );
  if (real) {
    for (const [id, change, reset] of [
      [
        'track1',
        "payload=JSON_SET(payload,'$.retired_at','2026-12-18T00:00:00.000Z')",
        "payload=JSON_REMOVE(payload,'$.retired_at')",
      ],
      ['video-track1', 'removed_at=UTC_TIMESTAMP(3)', 'removed_at=NULL'],
    ]) {
      await db.execute(
        'UPDATE document_lms_reference SET ' + change + ' WHERE entity_id=?',
        [id],
      );
      if (id === 'track1')
        assert.equal((await request('')).body.items[0].track_id, 'track2');
      assert.equal(
        (await request('/track1/improvements', 'POST', body)).status,
        201,
      );
      const denied = await request('/track1/improvements', 'POST', {
        ...body,
        request_id: randomUUID(),
      });
      assert.equal(denied.status, 409);
      assert.equal(denied.body.code, 'COURSE_RETIRED');
      assert.equal(
        (await request('/track1/improvements')).body.items.length,
        1,
      );
      await db.execute(
        'UPDATE document_lms_reference SET ' + reset + ' WHERE entity_id=?',
        [id],
      );
    }
  }
  const { request_id: _, ...fields } = body;
  void _;
  assert.equal(
    (
      await request(
        '/track1/improvements/' + saved.id,
        'PATCH',
        { ...fields, version: 1 },
        'other',
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request('/track2/improvements/' + saved.id, 'DELETE', {
        version: 1,
      })
    ).status,
    404,
  );
  const updates = await Promise.all([
    request(
      '/track1/improvements/' + saved.id,
      'PATCH',
      { ...fields, version: 1, status: 'completed' },
      'lead',
    ),
    request(
      '/track1/improvements/' + saved.id,
      'PATCH',
      { ...fields, version: 1, action: '동시 변경' },
      'lead',
    ),
  ]);
  assert.deepEqual(updates.map((r) => r.status).sort(), [200, 409]);
  const second = await request('/track1/improvements', 'POST', {
    ...body,
    request_id: randomUUID(),
    action_date: '2026-12-15',
  });
  assert.equal(second.status, 201);
  const page1 = await request('/track1/improvements?limit=1');
  assert.equal(page1.body.items[0].id, saved.id);
  assert.ok(page1.body.next_cursor);
  const page2 = await request(
    '/track1/improvements?limit=1&cursor=' +
      encodeURIComponent(page1.body.next_cursor),
  );
  assert.equal(page2.body.items[0].id, second.body.id);
  assert.equal(
    (
      await request(
        '/track2/improvements?cursor=' +
          encodeURIComponent(page1.body.next_cursor),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await request('/track1/improvements/' + saved.id, 'DELETE', {
        version: 1,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await request('/track1/improvements/' + saved.id, 'DELETE', {
        version: 2,
      })
    ).status,
    204,
  );
  assert.equal(
    (await request('/track1/improvements', 'POST', body)).status,
    409,
  );
  assert.equal((await request('/track1/improvements')).body.items.length, 1);
  console.log(
    'PASS: HTTP auth/CSRF, catalog, membership, idempotency, versions, author/lead permissions, cursor and deletion; ' +
      (real
        ? 'real isolated MySQL'
        : 'memory SQL adapter (not MySQL concurrency verification)'),
  );
} finally {
  if (app) await app.close();
  if (identity) await new Promise((resolve) => identity.close(resolve));
  if (source) {
    for (const name of [...created].reverse()) {
      assert(names.includes(name));
      await source.query('DROP TABLE IF EXISTS ' + prefix + name);
    }
    await source.end();
  }
}
