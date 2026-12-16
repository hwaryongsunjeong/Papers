// Browser integration with deterministic v2 responses; does not mutate a real service.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(
  pathToFileURL(process.env.CALENDAR_TEST_PLAYWRIGHT_MODULE).href
);
const origin = process.env.CALENDAR_TEST_WEB_ORIGIN ?? 'http://localhost:4311';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const id = '10000000-0000-4000-8000-000000000001';
const team = '20000000-0000-4000-8000-000000000001';
const personal = '20000000-0000-4000-8000-000000000002';
const eventId = '30000000-0000-4000-8000-000000000001';
const date = '2026-12-16T00:00:00Z';
const user = {
  id,
  login_id: 'staff@example.test',
  name: '검증 직원',
  role: 'STAFF',
  department_key: 'service',
  is_active: true,
  must_change_password: false,
  created_at: date,
  version: 1,
};
const owner = { id, name: user.name };
const csrf = 'x'.repeat(32);
const calendars = [
  {
    id: team,
    name: '팀 일정',
    color: '#123456',
    scope: 'team',
    department_key: 'service',
    owner,
    built_in: true,
  },
  {
    id: personal,
    name: '내 일정',
    color: '#123456',
    scope: 'personal',
    department_key: null,
    owner,
    built_in: true,
  },
];
let events = [],
  favorites = [],
  failure = false,
  writeFailure = false,
  homeFailure = false;
const writes = [];
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  timezoneId: 'Asia/Seoul',
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await context.route('**/v2/**', async (route) => {
  const req = route.request(),
    url = new URL(req.url()),
    path = url.pathname.replace(/^.*\/v2/, '');
  const headers = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type,X-CSRF-Token',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
  };
  const reply = (body, status = 200) =>
    route.fulfill({
      status,
      headers,
      contentType: 'application/json',
      body: status === 204 ? '' : JSON.stringify(body),
    });
  if (req.method() === 'OPTIONS') return reply(null, 204);
  if (req.method() !== 'GET') {
    assert.equal(req.headers()['x-csrf-token'], csrf);
    writes.push({
      path,
      method: req.method(),
      body: req.postDataJSON(),
      query: url.search,
    });
  }
  if (path === '/auth/me') return reply({ user, csrf_token: csrf });
  if (path === '/calendars') {
    if (req.method() === 'GET') return reply({ items: calendars });
    const c = {
      ...req.postDataJSON(),
      id: '20000000-0000-4000-8000-000000000003',
      department_key: null,
      owner,
      built_in: false,
    };
    calendars.push(c);
    return reply(c, 201);
  }
  if (path.startsWith('/calendars/')) {
    const i = calendars.findIndex((c) => c.id === path.split('/').at(-1));
    if (req.method() === 'DELETE') {
      calendars.splice(i, 1);
      return reply(null, 204);
    }
    Object.assign(calendars[i], req.postDataJSON());
    return reply(calendars[i]);
  }
  if (path === '/facilities') return reply({ items: [] });
  if (path === '/me/calendar-member-favorites')
    return reply({
      items: favorites.map((email) => ({ email, created_at: date })),
    });
  if (path.startsWith('/me/calendar-member-favorites/')) {
    const email = decodeURIComponent(path.split('/').at(-1));
    favorites =
      req.method() === 'DELETE'
        ? favorites.filter((e) => e !== email)
        : [...favorites, email];
    return reply(null, 204);
  }
  if (path.startsWith('/calendar-events')) {
    if (failure)
      return reply(
        {
          code: 'UNAVAILABLE',
          message: '일정 서버에 연결할 수 없습니다.',
          trace_id: 'test',
        },
        503,
      );
    if (req.method() === 'GET') return reply({ items: events });
    if (writeFailure)
      return reply(
        {
          code: 'FACILITY_BUSY',
          message: '예약이 겹칩니다. 다른 시간을 선택해 주세요.',
          trace_id: 'test',
        },
        409,
      );
    if (req.method() === 'DELETE') {
      events = [];
      return reply(null, 204);
    }
    const body = req.postDataJSON();
    const { facility_id, repeat, ...data } = body;
    events = [
      {
        ...data,
        id: eventId,
        scope: data.calendar_id === team ? 'team' : 'personal',
        facility: facility_id ? { id: facility_id, name: '회의실' } : null,
        attendees: data.attendees.map((a) => ({ ...a, user_id: null })),
        series: repeat
          ? {
              series_id: eventId,
              repeat_rule: repeat.rule,
              repeat_count: repeat.count,
            }
          : (events[0]?.series ?? null),
        author: owner,
        version: (events[0]?.version ?? 0) + 1,
      },
    ];
    return reply({ items: events }, req.method() === 'POST' ? 201 : 200);
  }
  if (path === '/documents') return reply({ items: [], next_cursor: null });
  if (homeFailure && ['/activities', '/reports/summary'].includes(path))
    return reply(
      { code: 'UNAVAILABLE', message: '홈 조회 실패', trace_id: 'test' },
      503,
    );
  if (path === '/activities')
    return reply({
      items: [
        {
          type: 'status_changed',
          document: { id: eventId, title: 'API에서 도착한 검토' },
          actor: owner,
          to_status: 'review',
          comment_excerpt: null,
          created_at: date,
        },
      ],
      next_cursor: null,
    });
  if (path === '/reports/summary')
    return reply({
      by_kind: [{ kind: 'general', count: 17 }],
      this_week: 3,
      latest: null,
      latest_lab_report: null,
    });
  if (path === '/notifications')
    return reply({ items: [], next_cursor: null, unread_count: 0 });
  return reply(
    { code: 'NOT_FOUND', message: '검증 범위 밖 API', trace_id: 'test' },
    404,
  );
});
async function visible(locator) {
  await locator.waitFor({ state: 'visible', timeout: 20000 });
}
async function select(label, text) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: text, exact: true }).click();
}
try {
  await page.goto(origin + '/calendar?date=2026-12-16');
  const add = page.getByRole('button', { name: '일정 추가', exact: true });
  await visible(add);
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('button')).some(
      (b) => b.textContent.includes('일정 추가') && !b.disabled,
    ),
  );
  await add.click();
  const dialog = page.getByRole('dialog');
  await visible(dialog);
  await dialog.getByLabel('제목', { exact: true }).fill('연결 검증 일정');
  await select('설비 예약', '선택 안 함');
  assert.equal(await page.getByRole('option', { name: '회의실 A' }).count(), 0);
  await select('반복', '매주');
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(events[0].calendar_id, personal);
  assert.equal(
    writes.find((w) => w.method === 'POST' && w.path === '/calendar-events')
      .body.repeat.rule,
    'weekly',
  );
  await page
    .getByRole('button', { name: /연결 검증 일정 2026/ })
    .first()
    .click();
  await page.getByRole('button', { name: '일정 수정', exact: true }).click();
  await dialog.getByLabel('제목', { exact: true }).fill('수정된 연결 일정');
  await select('변경 범위', '반복 일정 전체 (수정·삭제)');
  writeFailure = true;
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await visible(dialog.getByRole('alert'));
  assert.equal(
    await dialog.getByLabel('제목', { exact: true }).inputValue(),
    '수정된 연결 일정',
  );
  writeFailure = false;
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert(
    writes.some(
      (w) =>
        w.method === 'PATCH' &&
        w.query === '?apply=series' &&
        w.body.version === 1,
    ),
  );
  await page
    .getByRole('button', { name: /수정된 연결 일정 2026/ })
    .first()
    .click();
  await page.getByRole('button', { name: '일정 수정', exact: true }).click();
  await dialog.getByRole('button', { name: '일정 삭제', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(events.length, 0);
  await page.getByLabel('구성원 일정 검색').fill('MEMBER@example.test');
  await page
    .getByRole('button', { name: '구성원 즐겨찾기', exact: true })
    .click();
  await visible(
    page.getByRole('button', { name: 'member@example.test', exact: true }),
  );
  await page.getByRole('button', { name: '캘린더 만들기' }).click();
  await dialog.getByLabel('이름', { exact: true }).fill('테스트 개인 달력');
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: '테스트 개인 달력 설정' }).click();
  await dialog.getByLabel('이름', { exact: true }).fill('수정 개인 달력');
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: '수정 개인 달력 설정' }).click();
  await dialog.getByRole('button', { name: '삭제', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(calendars.length, 2);
  failure = true;
  await page.reload();
  await visible(
    page
      .getByRole('alert')
      .filter({ hasText: '일정 서버에 연결할 수 없습니다.' }),
  );
  failure = false;
  await page.getByRole('button', { name: '다시 시도', exact: true }).click();
  await page
    .getByRole('alert')
    .filter({ hasText: '일정 서버에 연결할 수 없습니다.' })
    .waitFor({ state: 'hidden' });
  events = [
    {
      id: eventId,
      calendar_id: team,
      title: '다른 직원 일정',
      start_at: date,
      end_at: '2026-12-16T01:00:00Z',
      all_day: false,
      kind: 'general',
      document_id: null,
      description: null,
      location: null,
      meeting_url: null,
      facility: null,
      attendees: [],
      series: null,
      scope: 'team',
      author: { id: '10000000-0000-4000-8000-000000000009', name: '동료' },
      version: 1,
    },
  ];
  await page.reload();
  await page
    .getByRole('button', { name: /다른 직원 일정 2026/ })
    .first()
    .click();
  assert.equal(
    await page.getByRole('button', { name: '일정 수정', exact: true }).count(),
    0,
  );
  user.role = 'LEAD';
  await page.reload();
  await page
    .getByRole('button', { name: /다른 직원 일정 2026/ })
    .first()
    .click();
  await visible(page.getByRole('button', { name: '일정 수정', exact: true }));
  user.role = 'STAFF';
  events = [];
  await page.goto(origin + '/');
  await page.getByRole('tab', { name: '최근 활동', exact: true }).click();
  await visible(page.getByText('API에서 도착한 검토', { exact: true }));
  homeFailure = true;
  await page.reload();
  await page.getByRole('tab', { name: '최근 활동', exact: true }).click();
  await visible(page.getByRole('alert').filter({ hasText: '홈 조회 실패' }));
  assert.equal(
    await page.getByText('아직 기록된 팀 활동이 없어요.').count(),
    0,
  );
  homeFailure = false;
  await page.getByRole('button', { name: '다시 시도', exact: true }).click();
  await visible(page.getByText('API에서 도착한 검토', { exact: true }));
  user.role = 'ADMIN';
  user.department_key = null;
  await page.reload();
  await visible(page.getByText('이번 주 도착 3건', { exact: true }));
  assert(
    (await page.locator('[data-executive-home]').innerText()).includes('17'),
  );
  homeFailure = true;
  await page.reload();
  await visible(page.getByRole('alert').filter({ hasText: '홈 조회 실패' }));
  assert.equal(
    await page.getByText('이번 주 도착 0건', { exact: true }).count(),
    0,
  );
  homeFailure = false;
  await page.getByRole('button', { name: '다시 시도', exact: true }).click();
  await visible(page.getByText('이번 주 도착 3건', { exact: true }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + '/calendar?date=2026-12-16');
  await visible(add);
  await page.screenshot({
    path: '/tmp/papers-calendar-mobile.png',
    fullPage: true,
  });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
    'mobile overflow',
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS: calendar CRUD, series/version/CSRF, conflict draft retention, calendar settings, favorites, outage/retry, staff/lead controls, activities/summary recovery, mobile',
  );
} finally {
  await browser.close();
}
