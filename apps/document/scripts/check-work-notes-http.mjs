// Actual Nest HTTP with Identity HTTP fixture. WORK_NOTES_TEST_DB=1 uses isolated MySQL tables.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { database } from '@papers/server';
import { createServer } from 'node:http';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { WorkNotesV2, WorkNotesController } from '../dist/v2/work-notes.js';
import { IdentityV2 } from '../dist/v2/identity.js';
import { DocumentsV2 } from '../dist/v2/documents.js';
import { DocumentErrors } from '../dist/v2/module.js';
const state = new Map();
const memory = {
  async execute(sql, args) {
    const [user, slug, item] = args,
      key = [user, slug, item].join('/');
    if (sql.startsWith('SELECT'))
      return [
        [...state.values()]
          .filter((r) => r.user === user && r.slug === slug)
          .map((r) => ({ item_id: r.item })),
        [],
      ];
    if (sql.startsWith('INSERT')) state.set(key, { user, slug, item });
    else if (sql.startsWith('DELETE')) {
      for (const [k, r] of state)
        if (
          r.user === user &&
          r.slug === slug &&
          (item === undefined || r.item === item)
        )
          state.delete(k);
    } else throw new Error('Unexpected SQL');
    return [{ affectedRows: 1 }, []];
  },
};
const real = process.env.WORK_NOTES_TEST_DB === '1';
const source = real ? database('document') : null;
const table =
  'test_' + randomUUID().replaceAll('-', '').slice(0, 10) + '_work_note_check';
let created = false;
const db = source
  ? {
      execute: (sql, args) =>
        source.execute(sql.replace(/\bwork_note_check\b/g, table), args),
    }
  : memory;
const user = {
  id: '10000000-0000-4000-8000-000000000001',
  login_id: 'staff@example.test',
  name: '직원',
  role: 'STAFF',
  department_key: 'service',
  is_active: true,
  must_change_password: false,
  created_at: '2026-12-01T00:00:00Z',
  version: 1,
};
const csrf = 'x'.repeat(32);
const identity = createServer((req, res) => {
  const cookie = req.headers.cookie;
  res.setHeader('Content-Type', 'application/json');
  if (!cookie) {
    res.writeHead(401);
    res.end('{}');
    return;
  }
  const other = cookie === 'fixture=other';
  res.end(
    JSON.stringify({
      user: {
        ...user,
        id: other ? '10000000-0000-4000-8000-000000000002' : user.id,
      },
      csrf_token: csrf,
    }),
  );
});
await new Promise((resolve) => identity.listen(0, '127.0.0.1', resolve));
process.env.IDENTITY_URL = 'http://127.0.0.1:' + identity.address().port;
process.env.WEB_ORIGIN = 'http://localhost:4311';
class TestModule {}
Module({
  controllers: [WorkNotesController],
  providers: [
    WorkNotesV2,
    IdentityV2,
    { provide: DocumentsV2, useValue: { db } },
  ],
})(TestModule);
const app = await NestFactory.create(TestModule, { logger: false });
app.useGlobalFilters(new DocumentErrors());
await app.listen(0, '127.0.0.1');
const base = await app.getUrl();
const path = '/v2/me/work-notes/weekly-report/checklist';
async function request(
  suffix = '',
  method = 'GET',
  body,
  cookie = 'fixture=me',
  token = csrf,
) {
  return fetch(base + path + suffix, {
    method,
    headers: {
      cookie,
      origin: process.env.WEB_ORIGIN,
      'x-csrf-token': token,
      'content-type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
try {
  if (source) {
    const ddl = await readFile(
      new URL('../migrations-v2/013_work_note_checks.sql', import.meta.url),
      'utf8',
    );
    await source.query(ddl.replace(/\bwork_note_check\b/g, table));
    created = true;
  }
  assert.equal((await request('', 'GET', undefined, '')).status, 401);
  assert.equal(
    (await request('/scope', 'PUT', { checked: true }, 'fixture=me', 'wrong'))
      .status,
    403,
  );
  assert.equal(
    (await request('/unknown', 'PUT', { checked: true })).status,
    400,
  );
  assert.equal(
    (await request('/scope', 'PUT', { checked: true, user_id: 'other' }))
      .status,
    400,
  );
  const writes = await Promise.all(
    ['scope', 'scope', 'facts'].map((item) =>
      request('/' + item, 'PUT', { checked: true }),
    ),
  );
  for (const result of writes) assert.equal(result.status, 204);
  assert.deepEqual((await (await request()).json()).checked_item_ids, [
    'scope',
    'facts',
  ]);
  assert.deepEqual(
    (await (await request('', 'GET', undefined, 'fixture=other')).json())
      .checked_item_ids,
    [],
  );
  await request('/sources', 'PUT', { checked: true }, 'fixture=other');
  assert.equal(
    (await request('/scope', 'PUT', { checked: false })).status,
    204,
  );
  assert.deepEqual((await (await request()).json()).checked_item_ids, [
    'facts',
  ]);
  assert.equal((await request('', 'DELETE')).status, 204);
  assert.deepEqual((await (await request()).json()).checked_item_ids, []);
  assert.deepEqual(
    (await (await request('', 'GET', undefined, 'fixture=other')).json())
      .checked_item_ids,
    ['sources'],
  );
  console.log(
    'PASS: actual HTTP routes, Identity HTTP, CSRF, validation, idempotent writes, user isolation and reset; ' +
      (real ? 'real isolated MySQL' : 'in-memory SQL adapter'),
  );
} finally {
  await app.close();
  await new Promise((resolve) => identity.close(resolve));
  if (source) {
    try {
      if (created) await source.query('DROP TABLE ' + table);
    } finally {
      await source.end();
    }
    console.log('Isolated test table removed:', table);
  }
}
