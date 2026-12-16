// Real MySQL/HTTP checks in disposable prefixed tables, never application tables.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { database } from '@papers/server';
import { Calendars } from '../dist/calendar/service.js';
import { CalendarController } from '../dist/calendar/controller.js';
import { DocumentHome, weekBounds } from '../dist/v2/home.js';
import { DocumentsV2 } from '../dist/v2/documents.js';
import { IdentityV2 } from '../dist/v2/identity.js';
import { DocumentErrors } from '../dist/v2/module.js';
const prefix = 'test_' + randomUUID().replaceAll('-', '').slice(0, 10) + '_';
const created = [];
const source = database('document');
let known = [];
const rewrite = (sql) =>
  sql.replace(
    new RegExp('\\b(' + known.join('|') + ')\\b', 'g'),
    (name) => prefix + name,
  );
const wrap = (target) =>
  new Proxy(target, {
    get(obj, key) {
      if (key === 'query' || key === 'execute')
        return (sql, args) => obj[key](rewrite(sql), args);
      if (key === 'getConnection')
        return async () => wrap(await obj.getConnection());
      const v = obj[key];
      return typeof v === 'function' ? v.bind(obj) : v;
    },
  });
const db = wrap(source);
const users = Object.fromEntries(
  ['staff', 'other', 'lead', 'lab', 'admin', 'inactive'].map((name) => [
    name,
    {
      id: randomUUID(),
      login_id: name + '@example.invalid',
      name,
      is_active: name !== 'inactive',
      must_change_password: false,
      created_at: '2026-01-01T00:00:00Z',
      version: 1,
      role: name === 'admin' ? 'ADMIN' : name === 'lead' ? 'LEAD' : 'STAFF',
      department_key:
        name === 'admin' ? null : name === 'lab' ? 'lab' : 'service',
    },
  ]),
);
let identity, app, documents;
try {
  const sql = (
    await Promise.all(
      [
        '001_documents.sql',
        '002_document_workflow.sql',
        '003_comment_deletion.sql',
        '012_calendar.sql',
      ].map((file) =>
        readFile(new URL('../migrations-v2/' + file, import.meta.url), 'utf8'),
      ),
    )
  ).join('\n');
  known = [...sql.matchAll(/CREATE TABLE ([a-z_]+)/g)].map((m) => m[1]);
  assert.ok(known.includes('document') && known.includes('calendar'));
  for (const statement of sql
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)) {
    await db.query(statement);
    const name = statement.match(/CREATE TABLE ([a-z_]+)/)?.[1];
    if (name) created.push(name);
  }
  identity = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    const u = users[req.headers.cookie];
    if (!u) {
      res.writeHead(req.headers.cookie === 'unavailable' ? 503 : 401);
      res.end('{}');
      return;
    }
    res.end(JSON.stringify({ user: u, csrf_token: 'x'.repeat(40) }));
  });
  await new Promise((resolve) => identity.listen(0, '127.0.0.1', resolve));
  process.env.IDENTITY_URL = 'http://127.0.0.1:' + identity.address().port;
  process.env.WEB_ORIGIN = 'http://localhost:3000';
  const auth = new IdentityV2();
  documents = new DocumentsV2(auth);
  await documents.db.end();
  documents.db = db;
  class TestModule {}
  Module({
    controllers: [CalendarController],
    providers: [
      { provide: Calendars, useValue: new Calendars(documents, auth) },
      { provide: DocumentHome, useValue: new DocumentHome(documents, auth) },
    ],
  })(TestModule);
  app = await NestFactory.create(TestModule, { logger: false });
  app.useGlobalFilters(new DocumentErrors());
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  async function call(
    path,
    method = 'GET',
    body,
    role = 'staff',
    status = 200,
    extra = {},
  ) {
    const r = await fetch(base + '/v2' + path, {
      method,
      headers: {
        cookie: role,
        origin: process.env.WEB_ORIGIN,
        'x-csrf-token': 'x'.repeat(40),
        'content-type': 'application/json',
        ...extra,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(30000),
    });
    const data = r.status === 204 ? null : await r.json();
    assert.equal(
      r.status,
      status,
      `${method} ${path}: ${JSON.stringify(data)}`,
    );
    return data;
  }
  const create = (path, body, role = 'staff', status = 201) =>
    call(path, 'POST', body, role, status);
  await call('/calendars', 'GET', undefined, '', 401);
  await call('/calendars', 'GET', undefined, 'inactive', 403);
  await call('/calendars', 'GET', undefined, 'unavailable', 503);
  await call(
    '/calendars',
    'POST',
    { name: 'test', scope: 'personal', color: '#123456' },
    'staff',
    403,
    { 'x-csrf-token': '' },
  );
  await db.execute('DELETE FROM calendar_write_lock');
  await call('/calendars', 'GET', undefined, 'staff', 503);
  await db.execute('INSERT INTO calendar_write_lock(id) VALUES(1)');
  const staff = (await call('/calendars')).items;
  const team = staff.find((c) => c.scope === 'team');
  const personal = staff.find((c) => c.scope === 'personal');
  assert.equal(staff.length, 2);
  const lead = (await call('/calendars', 'GET', undefined, 'lead')).items;
  assert.equal(lead.find((c) => c.scope === 'team').id, team.id);
  assert.equal(
    lead.some((c) => c.id === personal.id),
    false,
  );
  const other = (await call('/calendars', 'GET', undefined, 'other')).items;
  const otherPrivate = other.find((c) => c.scope === 'personal');
  assert.equal(
    (await call('/calendars', 'GET', undefined, 'admin')).items.length,
    1,
  );
  await create(
    '/calendars',
    { name: 'forbidden', color: '#123456', scope: 'team' },
    'admin',
    403,
  );
  await call('/calendars/' + personal.id, 'DELETE', undefined, 'staff', 409);
  const custom = await create('/calendars', {
    name: '개인',
    color: '#123456',
    scope: 'personal',
  });
  await call('/calendars/' + custom.id, 'PATCH', { name: '변경' }, 'lead', 404);
  await call(
    '/calendars/' + custom.id,
    'PATCH',
    { scope: 'team' },
    'staff',
    400,
  );
  assert.equal(
    (await call('/calendars/' + custom.id, 'PATCH', { name: '수정' })).name,
    '수정',
  );
  const customTeam = await create('/calendars', {
    name: '팀 추가',
    color: '#123456',
    scope: 'team',
  });
  await call(
    '/calendars/' + customTeam.id,
    'PATCH',
    { name: '위조' },
    'other',
    403,
  );
  await call('/calendars/' + customTeam.id, 'DELETE', undefined, 'lead', 204);
  const facility = randomUUID();
  await db.execute('INSERT INTO facility(id,name) VALUES(?,?)', [
    facility,
    '테스트 설비',
  ]);
  assert.equal((await call('/facilities')).items.length, 1);
  const input = {
    calendar_id: team.id,
    title: '팀 회의',
    start_at: '2027-01-10T01:00:00Z',
    end_at: '2027-01-10T02:00:00Z',
    all_day: false,
    kind: 'review',
    description: '유지할 설명',
    attendees: [{ email: 'member@example.invalid', response: 'accepted' }],
  };
  const range = '?from=2027-01-01T00:00:00Z&to=2027-02-01T00:00:00Z';
  const secret = (
    await create('/calendar-events', {
      ...input,
      calendar_id: personal.id,
      title: '개인 비밀',
    })
  ).items[0];
  assert.equal(
    (
      await call(
        '/calendar-events' + range + '&calendar_ids=' + personal.id,
        'GET',
        undefined,
        'lead',
      )
    ).items.length,
    0,
  );
  assert.equal(
    (
      await call(
        '/calendar-events' + range + '&attendee_email=member@example.invalid',
        'GET',
        undefined,
        'other',
      )
    ).items.length,
    0,
  );
  await call(
    '/calendar-events/' + secret.id,
    'PATCH',
    { version: 1, title: '볼 수 없음' },
    'admin',
    404,
  );
  const event = (await create('/calendar-events', input)).items[0];
  assert.equal(
    (await call('/calendar-events' + range, 'GET', undefined, 'other')).items
      .length,
    1,
  );
  await call(
    '/calendar-events/' + event.id,
    'PATCH',
    { version: 1, title: '변경' },
    'other',
    403,
  );
  const updated = (
    await call(
      '/calendar-events/' + event.id,
      'PATCH',
      { version: 1, title: '팀장 수정' },
      'lead',
    )
  ).items[0];
  assert.equal(updated.kind, 'review');
  assert.equal(updated.description, input.description);
  assert.equal(updated.attendees.length, 1);
  assert.equal(updated.version, 2);
  await call(
    '/calendar-events/' + event.id,
    'PATCH',
    { version: 1, title: '오래됨' },
    'staff',
    409,
  );
  await create(
    '/calendar-events',
    { ...input, scope: 'personal' },
    'staff',
    400,
  );
  await call(
    '/calendar-events?from=2027-01-01T00:00:00Z&to=2027-05-01T00:00:00Z',
    'GET',
    undefined,
    'staff',
    400,
  );
  const race = await Promise.all([
    fetch(base + '/v2/calendar-events', {
      method: 'POST',
      headers: {
        cookie: 'staff',
        origin: process.env.WEB_ORIGIN,
        'x-csrf-token': 'x'.repeat(40),
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        ...input,
        title: '숨길 예약',
        facility_id: facility,
      }),
    }),
    fetch(base + '/v2/calendar-events', {
      method: 'POST',
      headers: {
        cookie: 'other',
        origin: process.env.WEB_ORIGIN,
        'x-csrf-token': 'x'.repeat(40),
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        ...input,
        calendar_id: otherPrivate.id,
        title: '다른 개인 예약',
        facility_id: facility,
      }),
    }),
  ]);
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
  const responses = await Promise.all(race.map((r) => r.json()));
  const denied = responses.find((r) => r.code);
  assert.equal(denied.code, 'FACILITY_BUSY');
  assert.doesNotMatch(
    JSON.stringify(denied),
    /숨길 예약|다른 개인 예약|calendar_id/,
  );
  await create('/calendar-events', {
    ...input,
    start_at: input.end_at,
    end_at: '2027-01-10T03:00:00Z',
    facility_id: facility,
  });
  const [before] = await db.execute('SELECT COUNT(*) AS n FROM calendar_event');
  await create(
    '/calendar-events',
    {
      ...input,
      start_at: '2027-01-09T01:00:00Z',
      end_at: '2027-01-09T02:00:00Z',
      facility_id: facility,
      repeat: { rule: 'daily', count: 3 },
    },
    'staff',
    409,
  );
  const [after] = await db.execute('SELECT COUNT(*) AS n FROM calendar_event');
  assert.equal(before[0].n, after[0].n);
  await create(
    '/calendar-events',
    { ...input, facility_id: randomUUID() },
    'staff',
    404,
  );
  const series = (
    await create('/calendar-events', {
      ...input,
      start_at: '2027-01-20T01:00:00Z',
      end_at: '2027-01-20T02:00:00Z',
      repeat: { rule: 'daily', count: 3 },
    })
  ).items;
  assert.equal(series.length, 3);
  assert.equal(new Set(series.map((e) => e.series.series_id)).size, 1);
  const shifted = (
    await call('/calendar-events/' + series[0].id + '?apply=series', 'PATCH', {
      version: 1,
      start_at: '2027-01-20T02:00:00Z',
      end_at: '2027-01-20T03:00:00Z',
    })
  ).items;
  assert.equal(shifted.length, 3);
  assert.ok(shifted.every((e) => e.start_at.includes('T02:00:00')));
  await call('/calendar-events/' + series[1].id, 'PATCH', {
    version: 2,
    calendar_id: personal.id,
  });
  await call(
    '/calendar-events/' + series[0].id + '?apply=series',
    'PATCH',
    { version: 2, title: '일괄 변경 실패' },
    'lead',
    404,
  );
  const unchanged = (await call('/calendar-events' + range)).items.find(
    (e) => e.id === series[0].id,
  );
  assert.equal(unchanged.title, input.title);
  await call(
    '/calendar-events/' + series[0].id + '?apply=series',
    'DELETE',
    undefined,
    'lead',
    404,
  );
  await call(
    '/calendar-events/' + series[0].id + '?apply=series',
    'DELETE',
    undefined,
    'staff',
    204,
  );
  await call('/calendars/' + personal.id, 'DELETE', undefined, 'staff', 409);
  const temporary = (
    await create('/calendar-events', { ...input, calendar_id: custom.id })
  ).items[0];
  await call('/calendars/' + custom.id, 'DELETE', undefined, 'staff', 409);
  await call(
    '/calendar-events/' + temporary.id,
    'DELETE',
    undefined,
    'staff',
    204,
  );
  await call('/calendars/' + custom.id, 'DELETE', undefined, 'staff', 204);
  await call(
    '/me/calendar-member-favorites/MEMBER%40example.invalid',
    'PUT',
    undefined,
    'staff',
    204,
  );
  await call(
    '/me/calendar-member-favorites/member%40example.invalid',
    'PUT',
    undefined,
    'staff',
    204,
  );
  assert.equal((await call('/me/calendar-member-favorites')).items.length, 1);
  assert.equal(
    (await call('/me/calendar-member-favorites', 'GET', undefined, 'other'))
      .items.length,
    0,
  );
  await call(
    '/me/calendar-member-favorites/member%40example.invalid',
    'DELETE',
    undefined,
    'staff',
    204,
  );
  assert.deepEqual((await call('/me/calendar-member-favorites')).items, []);
  console.log(
    'PASS calendar defaults, private/team permissions, PATCH preservation, concurrent reservations, recurrence atomicity and private-series denial, favorites',
  );
  await call('/activities?department_key=lab', 'GET', undefined, 'staff', 403);
  await call(
    '/activities?department_key=service',
    'GET',
    undefined,
    'admin',
    403,
  );
  await call('/reports/summary', 'GET', undefined, 'staff', 403);
  const empty = await call('/reports/summary', 'GET', undefined, 'admin');
  assert.equal(empty.latest, null);
  assert.equal(empty.by_kind.length, 5);
  assert.equal(empty.this_week, 0);
  const ids = Array.from({ length: 5 }, () => randomUUID());
  const week = weekBounds();
  for (let i = 0; i < 5; i++)
    await db.execute(
      `INSERT INTO document(id,dept_key,kind,status,title,author_user_id,author_name,confirmer_user_id,confirmer_name,confirmed_at,deleted_at,report_data) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        ids[i],
        i === 3 ? 'lab' : 'service',
        i === 3 ? 'lab_report' : 'general',
        i === 0 ? 'draft' : 'confirmed',
        'doc' + i,
        users.staff.id,
        'staff',
        i === 0 ? null : users.lead.id,
        i === 0 ? null : 'lead',
        i === 0 ? null : week.from.slice(0, 23).replace('T', ' '),
        i === 4 ? '2026-01-01 00:00:00' : null,
        i === 3
          ? JSON.stringify({ kind: 'lab_report', version: 1, data: {} })
          : null,
      ],
    );
  for (let i = 0; i < 5; i++) {
    await db.execute(
      "INSERT INTO document_status_history(document_id,new_status,actor_user_id,actor_name,created_at) VALUES(?,'confirmed',?,'staff','2026-12-16 00:00:00')",
      [ids[i], users.staff.id],
    );
    await db.execute(
      "INSERT INTO comment(document_id,author_user_id,author_name,text,comment_type,created_at,deleted_at) VALUES(?,?,'staff','comment','general','2026-12-16 00:00:00',?)",
      [ids[i], users.staff.id, i === 2 ? '2026-12-16 00:00:01' : null],
    );
  }
  const collected = [];
  let cursor = null;
  do {
    const page = await call(
      '/activities?department_key=service&limit=1' +
        (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''),
    );
    collected.push(...page.items);
    cursor = page.next_cursor;
  } while (cursor);
  assert.equal(collected.length, 5);
  assert.ok(collected.every((a) => !ids.slice(3).includes(a.document.id)));
  assert.equal(collected.filter((a) => a.type === 'comment').length, 2);
  const first = await call('/activities?department_key=service&limit=1');
  await call(
    '/activities?department_key=service&cursor=' +
      encodeURIComponent(first.next_cursor),
    'GET',
    undefined,
    'other',
    400,
  );
  const summary = await call('/reports/summary', 'GET', undefined, 'admin');
  assert.equal(summary.this_week, 3);
  assert.equal(summary.by_kind.find((k) => k.kind === 'general').count, 2);
  assert.equal(summary.by_kind.find((k) => k.kind === 'lab_report').count, 1);
  assert.equal(summary.latest_lab_report.id, ids[3]);
  assert.equal(summary.latest.editable, false);
  console.log(
    'PASS activity keyset ties/deletion/department isolation and administrator confirmed-only weekly summary',
  );
} finally {
  if (app) await app.close();
  if (identity) await new Promise((resolve) => identity.close(resolve));
  for (const name of created.reverse())
    await db.query('DROP TABLE IF EXISTS ' + name);
  await source.end();
  console.log('Isolated test tables removed:', prefix);
}
