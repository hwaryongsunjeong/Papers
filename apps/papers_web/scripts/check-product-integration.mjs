import { verifyInPage } from '../../identity/scripts/email-fixture.mjs';
// Local production UI and approved product-state APIs. Test credentials stay in memory.
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const origin = process.env.PB_UI_URL ?? 'http://localhost:3960';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const admin = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
});
const page = await admin.newPage();
page.setDefaultTimeout(20000);
const errors = [];
let activePage = page;
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
const suffix = randomUUID(),
  password = 'Pb!' + randomUUID();
const adminEmail = `product-admin-${suffix}@example.test`;
async function api(ctx, service, path, method = 'GET', body) {
  const base =
    service === 'identity' ? 'http://localhost:4010' : 'http://localhost:4020';
  const me = await ctx.request.get('http://localhost:4010/v1/auth/me');
  const csrf = (await me.json()).csrfToken;
  const result = await ctx.request.fetch(base + '/v1' + path, {
    method,
    headers: { Origin: origin, 'X-CSRF-Token': csrf },
    ...(body === undefined ? {} : { data: body }),
  });
  assert.ok(
    result.ok(),
    `${method} ${path.replace(/invites\/[^/]+/, 'invites/[token]')} HTTP ${result.status()}`,
  );
  return result.json();
}
try {
  await page.goto(origin + '/signup');
  await page.locator('[name=name]').fill('제품 연결 관리자');
  await page
    .locator('[name=email]')
    .fill(`product-founder-${suffix}@example.test`);
  await page.locator('[name=password]').fill(password);
  await page.locator('[name=confirm]').fill(password);
  await page.getByLabel('전체 동의', { exact: true }).check();
  await verifyInPage(page);
  await page.locator('button[type=submit]').click();
  await page.locator('[name=company]').fill('제품 연결 ' + suffix);
  await page.getByRole('button', { name: '회사 만들기', exact: true }).click();
  await page
    .getByRole('heading', { name: '관리자 계정을 등록하세요', exact: true })
    .waitFor();
  assert.equal(
    (await api(admin, 'identity', '/auth/me')).companies[0].role,
    'executive',
  );
  await page
    .getByRole('textbox', { name: '관리자 이메일', exact: true })
    .fill(adminEmail);
  await page
    .getByRole('button', { name: '초대 링크 만들기', exact: true })
    .click();
  const bootstrapLink = await page
    .getByLabel('관리자 초대 링크', { exact: true })
    .inputValue();
  await api(admin, 'identity', '/auth/logout', 'POST');
  await page.goto(bootstrapLink);
  await page.locator('[name=email]').fill(adminEmail);
  await page.locator('[name=name]').fill('제품 연결 관리자');
  await page.locator('[name=password]').fill(password);
  await page.getByRole('button', { name: '참여하기', exact: true }).click();
  await page.getByText('스페이스를 생성하세요', { exact: true }).waitFor();
  await page
    .getByRole('link', { name: '스페이스 만들기', exact: true })
    .click();
  await page.locator('[name=space]').fill('실제 API 공간');
  await page
    .getByRole('button', { name: '스페이스 만들기', exact: true })
    .click();
  await page.getByRole('button', { name: '건너뛰기', exact: true }).click();
  await page
    .getByRole('heading', {
      name: '어서오세요, 제품 연결 관리자님',
      exact: true,
    })
    .waitFor();
  const account = await api(admin, 'identity', '/auth/me');
  const space = account.spaces[0],
    company = account.companies[0];
  assert.ok(space && company);
  console.log('PASS designed signup → company → space → actual home');
  const authorEmail = `product-author-${suffix}@example.test`;
  const invite = await api(
    admin,
    'identity',
    `/companies/${company.id}/invites`,
    'POST',
    { email: authorEmail, role: 'member', spaceIds: [space.id] },
  );
  const author = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
  });
  const p = await author.newPage();
  activePage = p;
  p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(origin + '/invite/' + invite.token);
  await p.locator('[name=email]').fill(authorEmail);
  await p.locator('[name=name]').fill('문서 작성자');
  await p.locator('[name=password]').fill(password);
  await p.getByRole('button', { name: '참여하기', exact: true }).click();
  await p
    .getByRole('heading', { name: '어서오세요, 문서 작성자님', exact: true })
    .waitFor();
  console.log('PASS designed invitation acceptance and authenticated home');
  await api(author, 'identity', '/auth/logout', 'POST');
  await p.goto(origin + '/login');
  await p.locator('[name=email]').fill(authorEmail);
  await p.locator('[name=password]').fill(password);
  await p.getByRole('button', { name: '로그인', exact: true }).click();
  await p
    .getByRole('heading', { name: '어서오세요, 문서 작성자님', exact: true })
    .waitFor();
  console.log('PASS designed login uses persisted account');

  await p.goto(origin + `/spaces/${space.id}/templates`);
  await p.locator('[data-library-id]').first().waitFor();
  await p.locator('[data-library-id]').first().click();
  await p.getByRole('button', { name: '즐겨찾기', exact: true }).click();
  await p.waitForFunction(
    async () =>
      (
        await (
          await fetch('http://localhost:4010/v1/account/preferences', {
            credentials: 'include',
          })
        ).json()
      ).favorites.length === 1,
  );
  await p.getByRole('link', { name: '템플릿 사용', exact: true }).click();
  await p.getByRole('button', { name: '초안 만들기', exact: true }).waitFor();
  const newDocUrl = p.url();
  let invalidCreates = 0;
  const countCreates = (request) => {
    if (
      request.method() === 'POST' &&
      request.url().endsWith(`/spaces/${space.id}/documents`)
    )
      invalidCreates++;
  };
  p.on('request', countCreates);
  await p.goto(
    origin + `/spaces/${space.id}/docs/new/edit?template=${randomUUID()}`,
  );
  for (let attempt = 0; attempt < 2; attempt++) {
    await p.getByRole('button', { name: '초안 만들기', exact: true }).click();
    await p
      .getByText('사용할 수 없는 양식이에요. 목록에서 다시 선택해 주세요.', {
        exact: true,
      })
      .waitFor();
    await p.waitForFunction(() =>
      [...document.querySelectorAll('button')].some(
        (button) => button.textContent === '초안 만들기' && !button.disabled,
      ),
    );
    assert.equal(
      await p
        .getByText('생성 결과를 확인하지 못했어요.', { exact: false })
        .count(),
      0,
    );
  }
  assert.equal(
    invalidCreates,
    0,
    'invalid catalog references must not POST or permanently lock retry',
  );
  p.off('request', countCreates);
  await p.goto(newDocUrl);
  await p.getByRole('button', { name: '초안 만들기', exact: true }).waitFor();
  const beforeCreation = (
    await api(author, 'document', `/spaces/${space.id}/documents`)
  ).items.length;
  await p.reload();
  await p.getByRole('button', { name: '초안 만들기', exact: true }).waitFor();
  assert.equal(
    (await api(author, 'document', `/spaces/${space.id}/documents`)).items
      .length,
    beforeCreation,
    'opening/reloading a new document page must not write',
  );
  await p.getByRole('button', { name: '초안 만들기', exact: true }).click();
  await p.getByLabel('문서 제목', { exact: true }).fill('서버에 저장한 보고서');
  await p.getByRole('button', { name: '저장', exact: true }).click();
  await p.getByText('저장했어요.', { exact: true }).waitFor();
  const docUrl = p.url();
  await p.reload();
  await p.getByLabel('문서 제목', { exact: true }).waitFor();
  assert.equal(
    await p.getByLabel('문서 제목', { exact: true }).inputValue(),
    '서버에 저장한 보고서',
  );
  await p
    .getByLabel('문서 제목', { exact: true })
    .fill('버린 초안은 복원하면 안 됨');
  await p.getByRole('button', { name: '목록', exact: true }).click();
  await p.waitForURL('**/board');
  await p.goto(docUrl);
  await p.getByLabel('문서 제목', { exact: true }).waitFor();
  assert.equal(
    await p.getByLabel('문서 제목', { exact: true }).inputValue(),
    '서버에 저장한 보고서',
    'explicit discard must remove the tab draft before navigation',
  );
  assert.equal(
    await p
      .getByText('미저장 문서 초안을 복원했어요.', { exact: true })
      .count(),
    0,
  );
  let unrelatedReads = 0;
  const observe = (request) => {
    if (/\/documents\?|\/events\?|\/notifications\?/.test(request.url()))
      unrelatedReads++;
  };
  p.on('request', observe);
  await p.getByRole('button', { name: '사이드바 접기', exact: true }).click();
  await p.waitForFunction(
    async () =>
      (
        await (
          await fetch('http://localhost:4010/v1/account/preferences', {
            credentials: 'include',
          })
        ).json()
      ).compact === true,
  );
  p.off('request', observe);
  assert.equal(
    unrelatedReads,
    0,
    'a preference write must not refetch unrelated resources',
  );
  await p.getByRole('button', { name: '사이드바 펼치기', exact: true }).click();
  await p.waitForFunction(
    async () =>
      (
        await (
          await fetch('http://localhost:4010/v1/account/preferences', {
            credentials: 'include',
          })
        ).json()
      ).compact === false,
  );
  await p.route('**/v1/notifications?**', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
      },
      body: JSON.stringify({ code: 'UNAVAILABLE', message: '알림 연결 실패' }),
    }),
  );
  await p.reload();
  await p.getByLabel('문서 제목', { exact: true }).waitFor();
  await p
    .getByLabel('문서 제목', { exact: true })
    .fill('알림 장애 중 보존할 입력');
  await p.getByText('알림 연결 실패', { exact: false }).waitFor();
  assert.equal(
    await p.getByLabel('문서 제목', { exact: true }).inputValue(),
    '알림 장애 중 보존할 입력',
  );
  await p.unroute('**/v1/notifications?**');
  await p.getByRole('button', { name: '다시 불러오기', exact: true }).click();
  await p
    .getByText('알림 연결 실패', { exact: false })
    .waitFor({ state: 'hidden' });
  assert.equal(
    await p.getByLabel('문서 제목', { exact: true }).inputValue(),
    '알림 장애 중 보존할 입력',
  );
  await p.getByLabel('문서 제목', { exact: true }).fill('서버에 저장한 보고서');
  await p.getByRole('button', { name: '저장', exact: true }).click();
  await p.getByText('저장했어요.', { exact: true }).waitFor();
  await p.waitForRequest(
    (request) => request.url().includes('/v1/notifications?'),
    { timeout: 35000 },
  );
  console.log(
    'PASS invalid catalog can retry before POST; foreground notifications refresh periodically',
  );
  console.log(
    'PASS no write on route entry; discarded draft stays discarded; isolated preferences and notification failure preserve editor',
  );
  mkdirSync('/tmp/pb-product-ui', { recursive: true });
  await p.locator('.bn-editor').waitFor();
  await p.screenshot({
    path: '/tmp/pb-product-ui/document.png',
    fullPage: true,
  });
  await p.goto(origin + `/spaces/${space.id}/board`);
  await p
    .getByRole('link', {
      name: '서버에 저장한 보고서 작성한 문서',
      exact: true,
    })
    .waitFor();
  await p.screenshot({ path: '/tmp/pb-product-ui/board.png', fullPage: true });
  assert.match(docUrl, /\/docs\/[0-9a-f-]+\/edit$/);
  console.log(
    'PASS real catalog favorites → new document → save → reload → board',
  );
  await p.goto(origin + '/calendar');
  await p.getByRole('button', { name: '일정 추가', exact: true }).click();
  await p.getByLabel('제목', { exact: true }).fill('서버 일정');
  await p.getByRole('button', { name: '저장', exact: true }).click();
  await p.getByRole('dialog').waitFor({ state: 'hidden' });
  await p.reload();
  await p
    .locator('.calendarDetails')
    .getByText('서버 일정', { exact: true })
    .waitFor();
  await p.screenshot({
    path: '/tmp/pb-product-ui/calendar.png',
    fullPage: true,
  });
  console.log('PASS calendar save and reload');
  await page.goto(origin + `/spaces/${space.id}/members`);
  await page.getByText('문서 작성자', { exact: true }).first().waitFor();
  await page
    .getByRole('button', { name: '문서 작성자 관리', exact: true })
    .click();
  await page
    .getByRole('menuitem', { name: '팀장으로 변경', exact: true })
    .click();
  await page.getByRole('button', { name: '변경', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  const members = await api(
    admin,
    'identity',
    `/companies/${company.id}/members`,
  );
  assert.equal(
    members.items.find((m) => m.email === authorEmail).role,
    'leader',
  );
  console.log('PASS organization chart role confirmation persists');
  for (const path of [
    '/',
    '/notifications',
    `/spaces/${space.id}/templates`,
    `/spaces/${space.id}/blocks`,
    `/spaces/${space.id}/board`,
    '/calendar',
    '/me',
  ]) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(origin + path);
    await p
      .locator(
        '.pb-home-styles-shell, .pb-workspace-styles-surface, input[name=job]',
      )
      .first()
      .waitFor();
    if (process.env.PB_TEST_OVERFLOW === '1')
      await p.addStyleTag({
        content: 'body { min-width: 1800px !important; }',
      });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      path + ' mobile overflow',
    );
  }
  assert.deepEqual(errors, []);
  console.log('PASS mobile route widths; no browser exceptions');
} catch (e) {
  console.error(
    'UI failure at',
    new URL(activePage.url()).pathname,
    await activePage.locator('main, form').allTextContents(),
    errors,
  );
  throw e;
} finally {
  await browser.close();
}
