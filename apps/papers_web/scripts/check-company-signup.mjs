import {
  verifyFixture,
  verifyInPage,
} from '../../identity/scripts/email-fixture.mjs';
// Local services only. Unique fixture accounts; credentials remain in memory.
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const origin = process.env.PB_UI_URL ?? 'http://localhost:3960';
const base = 'http://localhost:4010/v1';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const password = 'Pb!' + randomUUID(),
  suffix = randomUUID();
const companyName = '회사 가입 회귀 ' + suffix;
const existingEmail = `existing-${suffix}@example.test`;
const errors = [];
async function request(context, path, body) {
  if (path === '/auth/signup' && !body.emailVerificationId)
    body = {
      ...body,
      emailVerificationId: await verifyFixture(async (p, m, b, status) => {
        const r = await request(context, p, b);
        assert.equal(r.status(), status);
        return r.json();
      }, body.email),
    };
  const me = await (await context.request.get(base + '/auth/me')).json();
  return context.request.post(base + path, {
    headers: { Origin: origin, 'X-CSRF-Token': me.csrfToken },
    data: body,
  });
}
async function form(email, verify = true) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(origin + '/signup');
  await page.locator('[name=name]').fill('가입 확인');
  await page.locator('[name=email]').fill(email);
  await page.locator('[name=password]').fill(password);
  await page.locator('[name=confirm]').fill(password);
  await page.getByLabel('전체 동의', { exact: true }).check();
  if (verify) {
    await verifyInPage(page);
    await page.locator('button[type=submit]').click();
    await page.locator('[name=company]').fill(companyName);
  }
  return { context, page };
}
try {
  const fixture = await browser.newContext();
  const first = await request(fixture, '/auth/signup', {
    email: existingEmail,
    password,
    name: '기존 계정',
    companyName,
  });
  assert.equal(first.status(), 201);
  const firstId = (await first.json()).companyId;
  const other = await browser.newContext();
  const second = await request(other, '/auth/signup', {
    email: `same-name-${suffix}@example.test`,
    password,
    name: '다른 계정',
    companyName,
  });
  assert.equal(
    second.status(),
    201,
    'company names are not unique across independent companies',
  );
  assert.notEqual((await second.json()).companyId, firstId);
  console.log(
    'PASS identical company name with another email creates an independent company',
  );

  const duplicate = await form(existingEmail, false),
    p = duplicate.page;
  let duplicatePosts = 0;
  p.on('request', (r) => {
    if (r.url() === base + '/auth/signup' && r.method() === 'POST')
      duplicatePosts++;
  });
  await p.getByRole('button', { name: '인증하기', exact: true }).click();
  await p
    .getByText('이미 가입한 이메일이에요.', {
      exact: true,
    })
    .waitFor();
  assert(
    await p.getByRole('button', { name: '다음', exact: true }).isDisabled(),
  );
  await p.locator('form').evaluate((f) => f.requestSubmit());
  assert.equal(duplicatePosts, 0);
  await p.locator('[name=email]').fill(`edited-${suffix}@example.test`);
  assert(
    await p.getByRole('button', { name: '인증하기', exact: true }).isEnabled(),
  );
  assert(
    await p.getByRole('button', { name: '다음', exact: true }).isDisabled(),
  );
  console.log(
    'PASS duplicate email blocked before company step with no signup POST',
  );
  const legacy = await browser.newPage();
  await legacy.goto(origin + '/workspace');
  await legacy
    .getByRole('button', { name: '새 회사 만들기', exact: true })
    .click();
  await legacy.waitForURL('**/signup');
  assert(
    await legacy
      .getByRole('button', { name: '다음', exact: true })
      .isDisabled(),
  );
  console.log('PASS legacy signup uses the shared verification flow');

  const recovery = await form(`recover-${suffix}@example.test`);
  let posts = 0;
  await recovery.page.route('**/v1/auth/signup', async (route) => {
    posts++;
    const result = await route.fetch();
    assert.equal(result.status(), 201);
    await route.fulfill({
      response: result,
      status: 502,
      json: { code: 'UPSTREAM_RESPONSE_LOST', message: '응답 전달 실패' },
    });
  });
  await recovery.page
    .getByRole('button', { name: '회사 만들기', exact: true })
    .click();
  await recovery.page
    .getByRole('heading', { name: '관리자 계정을 등록하세요', exact: true })
    .waitFor();
  assert.equal(posts, 1);
  const recovered = await (
    await recovery.context.request.get(base + '/auth/me')
  ).json();
  assert.equal(recovered.companies.length, 1);
  assert.equal(recovered.companies[0].role, 'executive');
  console.log(
    'PASS committed signup with failed response resumes authenticated founder onboarding without a second POST',
  );

  const lostCookieEmail = `lost-cookie-${suffix}@example.test`;
  const lostCookie = await form(lostCookieEmail);
  let lostCookiePosts = 0;
  await lostCookie.page.route('**/v1/auth/signup', async (route) => {
    lostCookiePosts++;
    const result = await route.fetch();
    assert.equal(result.status(), 201);
    // Simulate a committed write whose response and session Set-Cookie never
    // reach the browser. Keep the pre-existing verification cookie intact.
    await lostCookie.context.clearCookies({ name: /^pb_(session|csrf)$/ });
    await route.abort('connectionreset');
  });
  await lostCookie.page
    .getByRole('button', { name: '회사 만들기', exact: true })
    .click();
  await lostCookie.page
    .getByText(/^가입이 완료됐을 수 있어요\. 가입한 이메일로 로그인해 주세요/)
    .waitFor();
  assert.equal(lostCookiePosts, 1);
  await lostCookie.page
    .locator('form')
    .evaluate((form) => form.requestSubmit());
  assert.equal(lostCookiePosts, 1);
  assert.equal(
    (await (await lostCookie.context.request.get(base + '/auth/me')).json())
      .user,
    null,
  );
  await lostCookie.page
    .getByRole('link', { name: '기존 계정으로 로그인', exact: true })
    .click();
  await lostCookie.page.waitForURL('**/login');
  await lostCookie.page.locator('[name=email]').fill(lostCookieEmail);
  await lostCookie.page.locator('[name=password]').fill(password);
  await lostCookie.page
    .getByRole('button', { name: '로그인', exact: true })
    .click();
  await lostCookie.page.waitForURL(origin + '/');
  assert.equal(
    (await (await lostCookie.context.request.get(base + '/auth/me')).json())
      .companies.length,
    1,
  );
  console.log(
    'PASS committed signup with lost session cookies offers login, does not POST again, and resumes the existing account',
  );

  const sessionFailure = await form(`session-${suffix}@example.test`);
  let remainingFailures = 0,
    failedReads = 0;
  await sessionFailure.page.route('**/v1/auth/me', async (route) => {
    if (remainingFailures > 0) {
      remainingFailures--;
      failedReads++;
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'TEMPORARY_UNAVAILABLE',
          message: '재조회 실패',
        }),
      });
    } else await route.continue();
  });
  await sessionFailure.page.route('**/v1/auth/signup', async (route) => {
    const result = await route.fetch();
    assert.equal(result.status(), 201);
    remainingFailures = 2;
    await route.fulfill({ response: result });
  });
  await sessionFailure.page
    .getByRole('button', { name: '회사 만들기', exact: true })
    .click();
  await sessionFailure.page.waitForURL('**/onboarding/administrator?company=*');
  assert.equal(failedReads, 2);
  await sessionFailure.page
    .getByRole('textbox', { name: '관리자 이메일', exact: true })
    .waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'PASS signup success survives session refresh failure; no page errors',
  );
} finally {
  await browser.close();
}
