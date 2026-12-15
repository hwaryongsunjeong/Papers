// Frontend-only fault injection; never changes local accounts or stops services.
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const modulePath = process.env.CONNECTION_TEST_PLAYWRIGHT_MODULE;
if (!modulePath)
  throw new Error(
    'Set CONNECTION_TEST_PLAYWRIGHT_MODULE to an installed Playwright module.',
  );
const origin =
  process.env.CONNECTION_TEST_WEB_ORIGIN ?? 'http://localhost:3960';
const { chromium } = await import(pathToFileURL(modulePath).href);
const browser = await chromium.launch({
  headless: true,
  channel: process.env.CONNECTION_TEST_BROWSER_CHANNEL ?? 'chrome',
});
const screenshots = await mkdtemp(join(tmpdir(), 'papers-connection-ui-'));
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  let mode = 'fail';
  let release;
  let started;
  const requestStarted = new Promise((resolve) => {
    started = resolve;
  });
  const cors = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
  };
  let requests = 0;
  const session = {
    user: {
      id: 'fe1d9080-4b4d-47ea-a38b-cea6a038f628',
      name: '관리자',
      login_id: 'admin@example.com',
      role: 'ADMIN',
      department_key: null,
      is_active: true,
      must_change_password: false,
      created_at: '2026-12-15T00:00:00.000Z',
      version: 1,
    },
    csrf_token: 'a'.repeat(43),
  };
  await context.route('**/v2/auth/me', async (route) => {
    requests++;
    if (mode === 'hold')
      await new Promise((resolve) => {
        release = resolve;
        started();
      });
    if (mode === 'fail') return route.abort('connectionrefused');
    if (mode === 'server-error')
      return route.fulfill({
        status: 503,
        headers: cors,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'SERVICE_UNAVAILABLE',
          message: 'internal details should not be displayed',
          trace_id: 'test',
        }),
      });
    await route.fulfill({
      status: 200,
      headers: cors,
      contentType: 'application/json',
      body: JSON.stringify(session),
    });
  });
  await context.route('**/v2/users?**', (route) =>
    route.fulfill({
      status: 200,
      headers: cors,
      contentType: 'application/json',
      body: JSON.stringify({ items: [], next_cursor: null }),
    }),
  );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(origin + '/admin/users', { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '잠시 연결이 끊겼어요' }).waitFor();
  assert.equal(
    await page.getByRole('heading', { name: '직원 관리', exact: true }).count(),
    0,
  );
  assert.equal(
    await page.evaluate(() => document.activeElement?.id),
    'connection-title',
  );
  await page.screenshot({ path: join(screenshots, 'desktop.png') });
  mode = 'hold';
  const before = requests;
  await page.getByRole('button', { name: '다시 연결', exact: true }).click();
  await page.getByRole('button', { name: '연결 확인 중…' }).waitFor();
  assert.equal(
    await page.getByRole('button', { name: '연결 확인 중…' }).isDisabled(),
    true,
  );
  await requestStarted;
  assert.equal(requests, before + 1);
  mode = 'fail';
  release();
  await page.getByRole('button', { name: '다시 연결', exact: true }).waitFor();
  await context.setOffline(true);
  await page
    .getByText('인터넷 연결을 기다리고 있어요.', { exact: true })
    .waitFor();
  assert.equal(
    await page
      .getByRole('button', { name: '다시 연결', exact: true })
      .isDisabled(),
    true,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({ path: join(screenshots, 'mobile-offline.png') });
  mode = 'success';
  await context.setOffline(false);
  await page.getByRole('heading', { name: '직원 관리', exact: true }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/admin/users');
  mode = 'server-error';
  await page.goto(origin + '/change-password', {
    waitUntil: 'domcontentloaded',
  });
  await page.getByRole('heading', { name: '잠시 연결이 끊겼어요' }).waitFor();
  assert.equal(
    await page
      .getByText('internal details should not be displayed', { exact: true })
      .count(),
    0,
  );
  mode = 'success';
  await page.getByRole('button', { name: '다시 연결', exact: true }).click();
  await page
    .getByRole('heading', { name: '비밀번호 변경', exact: true })
    .waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'PASS: network failure, focus, retry busy/deduplication, offline state, automatic recovery to original route, mobile overflow, 503/password-page recovery; no page errors.',
  );
  console.log('Screenshots: ' + screenshots);
} finally {
  await browser.close();
}
