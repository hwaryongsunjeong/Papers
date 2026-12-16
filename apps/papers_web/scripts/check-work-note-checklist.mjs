// Frontend browser scenarios with injected v2 responses; no production writes.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(
  pathToFileURL(process.env.WORK_NOTE_TEST_PLAYWRIGHT_MODULE).href
);
const origin = process.env.WORK_NOTE_TEST_WEB_ORIGIN ?? 'http://localhost:4311';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage();
const baseUser = {
  id: '10000000-0000-4000-8000-000000000001',
  login_id: 'staff@example.test',
  name: '검증 직원',
  role: 'STAFF',
  department_key: 'service',
  is_active: true,
  must_change_password: false,
  created_at: '2026-12-01T00:00:00Z',
  version: 1,
};
let user = { ...baseUser },
  failRead = false,
  failWrite = false;
const csrf = 'x'.repeat(32),
  checks = new Map(),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await context.route('**/v2/**', async (route) => {
  const req = route.request(),
    path = new URL(req.url()).pathname.replace(/^.*\/v2/, '');
  const reply = (body, status = 200) =>
    route.fulfill({
      status,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'Content-Type,X-CSRF-Token',
        'Access-Control-Allow-Methods': 'GET,PUT,DELETE,OPTIONS',
      },
      contentType: 'application/json',
      body: status === 204 ? '' : JSON.stringify(body),
    });
  if (req.method() === 'OPTIONS') return reply(null, 204);
  if (path === '/auth/me') return reply({ user, csrf_token: csrf });
  if (path === '/documents') return reply({ items: [], next_cursor: null });
  if (path === '/notifications')
    return reply({ items: [], next_cursor: null, unread_count: 0 });
  const match = path.match(
    /^\/me\/work-notes\/([^/]+)\/checklist(?:\/([^/]+))?$/,
  );
  if (match) {
    const [, slug, item] = match,
      key = user.id + '/' + slug;
    if (
      (req.method() === 'GET' && failRead) ||
      (req.method() !== 'GET' && failWrite)
    )
      return reply(
        {
          code: 'UNAVAILABLE',
          message: '체크리스트 연결 실패',
          trace_id: 'test',
        },
        503,
      );
    const items = checks.get(key) ?? new Set();
    if (req.method() === 'GET')
      return reply({ slug, checked_item_ids: [...items] });
    assert.equal(req.headers()['x-csrf-token'], csrf);
    if (req.method() === 'PUT') {
      const b = req.postDataJSON();
      assert.deepEqual(Object.keys(b), ['checked']);
      if (b.checked) items.add(item);
      else items.delete(item);
      checks.set(key, items);
    }
    if (req.method() === 'DELETE') checks.set(key, new Set());
    return reply(null, 204);
  }
  return reply(
    { code: 'NOT_FOUND', message: '검증 범위 밖', trace_id: 'test' },
    404,
  );
});
const section = page.locator('#note-checklist');
const first = section.getByRole('checkbox').nth(0),
  second = section.getByRole('checkbox').nth(1);
async function count(n) {
  await section.getByText(`${n} / 4 확인`, { exact: true }).waitFor();
}
try {
  await page.goto(origin + '/work-notes/weekly-report');
  await count(0);
  await first.click();
  await count(1);
  await second.click();
  await count(2);
  await page.reload();
  await count(2);
  assert.equal(await first.isChecked(), true);
  await page.goto(origin + '/work-notes/review-ready');
  await count(0);
  await page.goto(origin + '/work-notes/weekly-report');
  await count(2);
  failWrite = true;
  await first.click();
  await section.getByRole('alert').waitFor();
  assert.equal(await first.isChecked(), true);
  failWrite = false;
  await section.getByRole('button', { name: '다시 불러오기' }).click();
  await count(2);
  await first.click();
  await count(1);
  failWrite = true;
  await section.getByRole('button', { name: '다시 점검하기' }).click();
  await section.getByRole('alert').waitFor();
  assert.equal(await second.isChecked(), true);
  failWrite = false;
  await section.getByRole('button', { name: '다시 불러오기' }).click();
  await count(1);
  await section.getByRole('button', { name: '다시 점검하기' }).click();
  await count(0);
  await first.click();
  await count(1);
  user = {
    ...baseUser,
    id: '10000000-0000-4000-8000-000000000002',
    role: 'ADMIN',
    department_key: null,
  };
  await page.reload();
  await count(0);
  await second.click();
  await count(1);
  assert.equal(await first.isChecked(), false);
  user = { ...baseUser };
  await page.reload();
  await count(1);
  assert.equal(await first.isChecked(), true);
  assert.equal(await second.isChecked(), false);
  failRead = true;
  await page.reload();
  await section.getByRole('alert').waitFor();
  assert.equal(await first.isDisabled(), true);
  assert.equal(
    await section.getByText('0 / 4 확인', { exact: true }).count(),
    0,
  );
  failRead = false;
  await section.getByRole('button', { name: '다시 불러오기' }).click();
  await count(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: '/tmp/papers-work-note-checklist-mobile.png' });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS: save/uncheck/reload, guide/user isolation, administrator, write/reset failure retention, read recovery, mobile',
  );
} finally {
  await browser.close();
}
