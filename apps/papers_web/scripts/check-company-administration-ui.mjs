import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { verifyInPage } from '../../identity/scripts/email-fixture.mjs';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const fixture = JSON.parse(
  await readFile('/tmp/pb-owner-ui-fixture.json', 'utf8'),
);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const captures = '/tmp/pb-company-administration-ui';
await mkdir(captures, { recursive: true });
const root = 'http://localhost:3960',
  path = '/companies/' + fixture.companyId;
const errors = [];
async function context(state, width = 1440) {
  const ctx = await browser.newContext({
    storageState: state,
    viewport: { width, height: 1000 },
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  return { ctx, page };
}
async function call(ctx, url, method = 'GET', data, status = 200) {
  const me = await ctx.request.get('http://localhost:4010/v1/auth/me');
  const account = await me.json();
  const response = await ctx.request.fetch('http://localhost:4010/v1' + url, {
    method,
    headers: { Origin: root, 'X-CSRF-Token': account.csrfToken },
    ...(data ? { data } : {}),
  });
  assert.equal(response.status(), status, method + ' ' + url);
  return response.json();
}
try {
  const { page } = await context(fixture.owner, 1920);
  await page.goto(root + path + '/administrators');
  await page
    .getByRole('heading', { name: '관리자 관리', exact: true })
    .waitFor();
  await page
    .getByRole('switch', {
      name: fixture.adminEmails[0] + ' 사원 권한',
      exact: true,
    })
    .waitFor();
  await page.screenshot({
    path: captures + '/owner-desktop.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page
    .getByRole('button', { name: '관리자 초대', exact: true })
    .first()
    .click();
  const address = `ui-admin-${randomUUID().slice(0, 8)}@example.test`;
  await page.getByLabel('초대할 이메일').fill(address + ',invalid,');
  await page.getByRole('button', { name: '2명 초대', exact: true }).click();
  await page
    .getByRole('alert')
    .filter({ hasText: '이메일 주소를 확인' })
    .waitFor();
  await page.getByRole('button', { name: 'invalid 삭제', exact: true }).click();
  await page.getByLabel('초대할 이메일').fill(address + ',');
  assert.equal(
    await page.getByRole('dialog').locator('span[data-invalid]').count(),
    1,
  );
  await page.screenshot({
    path: captures + '/invite-chips.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: '1명 초대', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.ok(
    await page
      .getByRole('button', { name: '관리자 초대', exact: true })
      .first()
      .evaluate((el) => el === document.activeElement),
    'invitation completion restores focus',
  );
  await page.getByRole('list').getByText(address, { exact: true }).waitFor();
  console.log(
    'PASS real owner board / email badges / validation / deduplication / batch API',
  );
  const toggle = page.getByRole('switch', {
    name: fixture.adminEmails[0] + ' 사원 권한',
    exact: true,
  });
  if ((await toggle.getAttribute('aria-checked')) === 'true') {
    await toggle.click();
    await page.getByRole('button', { name: '변경하기', exact: true }).click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
  }
  await toggle.click();
  await page
    .getByRole('dialog')
    .getByLabel('프로덕트', { exact: true })
    .check();
  await page.getByRole('button', { name: '변경하기', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(await toggle.getAttribute('aria-checked'), 'true');
  await page.reload();
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute('aria-checked'), 'true');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: captures + '/owner-mobile.png',
    fullPage: true,
    animations: 'disabled',
  });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    'mobile document overflow',
  );
  assert.ok(
    await page
      .getByRole('heading', { name: '관리자 관리', exact: true })
      .locator('xpath=ancestor::section[1]')
      .evaluate((el) => el.getBoundingClientRect().right <= innerWidth),
    'board exceeds viewport',
  );
  console.log('PASS employee access toggle persisted / 390px bounded table');
  const { ctx: admin, page: adminPage } = await context(fixture.admin);
  await adminPage.goto(root + '/spaces/' + fixture.first + '/board');
  await adminPage.getByRole('link', { name: '설정', exact: true }).waitFor();
  await adminPage.goto(root + '/');
  await adminPage.locator('.folderShelf').waitFor();
  await adminPage
    .getByRole('button', { name: '스페이스 선택', exact: true })
    .click();
  await adminPage
    .getByRole('menuitem', { name: '+ 스페이스 추가하기', exact: true })
    .waitFor();
  assert.ok(
    await adminPage.locator('a[href="/spaces/new"]').count(),
    'ON admin keeps space creation',
  );
  await adminPage.keyboard.press('Escape');
  await adminPage.goto(root + '/spaces/' + fixture.first + '/settings');
  await adminPage
    .getByRole('heading', { name: '스페이스 설정', exact: true })
    .waitFor();
  assert.equal(
    await adminPage.getByRole('link', { name: '관리자 계정 추가' }).count(),
    0,
    'only owner may add admins',
  );
  const employeeEmail = `ui-employee-${randomUUID().slice(0, 8)}@example.test`;
  const invite = await call(
    admin,
    path + '/invites',
    'POST',
    {
      email: employeeEmail,
      role: 'member',
      spaceIds: [fixture.first],
    },
    201,
  );
  const employee = await browser.newContext();
  await call(
    employee,
    '/invites/' + invite.token + '/accept',
    'POST',
    {
      email: employeeEmail,
      name: '박테스트',
      password: 'TestPassword!' + randomUUID(),
    },
    201,
  );
  await adminPage.goto(root + path + '/employees');
  await adminPage.getByText(employeeEmail, { exact: true }).waitFor();
  const row = adminPage.getByRole('row').filter({ hasText: employeeEmail });
  await row.getByRole('button', { name: '역할 변경', exact: true }).click();
  await adminPage
    .getByRole('dialog')
    .getByLabel('업무 역할', { exact: true })
    .selectOption('leader');
  await adminPage
    .getByRole('dialog')
    .getByLabel('팀', { exact: true })
    .selectOption('new');
  await adminPage.getByLabel('새 팀 이름').fill('디자인팀');
  await adminPage
    .getByRole('dialog')
    .getByRole('button', { name: '변경하기' })
    .click();
  await adminPage.getByRole('dialog').waitFor({ state: 'hidden' });
  await row.getByText('팀장', { exact: true }).waitFor();
  await row.getByRole('button', { name: '스페이스 이동' }).click();
  await adminPage
    .getByRole('dialog')
    .getByLabel('이동할 스페이스')
    .selectOption(fixture.second);
  await adminPage
    .getByRole('dialog')
    .getByRole('button', { name: '변경하기' })
    .click();
  await adminPage.getByRole('dialog').waitFor({ state: 'hidden' });
  await row.getByText('디자인', { exact: true }).waitFor();
  await row.getByRole('button', { name: '비활성화', exact: true }).click();
  await adminPage
    .getByRole('dialog')
    .getByRole('button', { name: '변경하기' })
    .click();
  await adminPage.getByRole('dialog').waitFor({ state: 'hidden' });
  await row.getByText('비활성', { exact: true }).waitFor();
  assert.equal((await call(employee, '/auth/me')).spaces.length, 0);
  await row.getByRole('button', { name: '다시 활성화', exact: true }).click();
  await adminPage
    .getByRole('dialog')
    .getByRole('button', { name: '변경하기' })
    .click();
  await adminPage.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal((await call(employee, '/auth/me')).spaces[0].id, fixture.second);
  await adminPage.screenshot({
    path: captures + '/employee-board.png',
    fullPage: true,
    animations: 'disabled',
  });
  console.log(
    'PASS real employee role promotion / space transfer / saved roster',
  );
  // A new recipient may open the invitation in a browser logged into another account.
  const invitee = await context(fixture.other);
  let mail;
  for (let i = 0; i < 20; i++) {
    const messages = await (
      await fetch(
        'http://127.0.0.1:4030/messages?email=' + encodeURIComponent(address),
      )
    ).json();
    mail = messages.at(-1);
    if (mail?.inviteUrl) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  assert.ok(mail?.inviteUrl);
  await invitee.page.goto(mail.inviteUrl);
  await invitee.page
    .getByRole('button', { name: '로그아웃하고 가입하기' })
    .click();
  await invitee.page
    .locator('#admin-password')
    .fill('NewAdmin!' + randomUUID());
  const password = await invitee.page.locator('#admin-password').inputValue();
  await invitee.page.locator('#admin-confirm').fill(password);
  await invitee.page.getByRole('checkbox').check();
  await invitee.page.screenshot({
    path: captures + '/admin-accept.png',
    fullPage: true,
    animations: 'disabled',
  });
  await invitee.page
    .getByRole('button', { name: '관리자 계정 만들기' })
    .click();
  await invitee.page.waitForURL('**/employees');
  await invitee.page
    .getByRole('heading', { name: '사원 관리', exact: true })
    .waitFor();
  console.log('PASS invitation password-only signup / automatic login');
  const personal = await context();
  await personal.page.goto(root + '/signup');
  assert.equal(
    await personal.page
      .getByRole('checkbox', { name: '전체 동의', exact: true })
      .isChecked(),
    false,
    'consent is explicit',
  );
  const signupEmail = `ui-owner-${randomUUID().slice(0, 8)}@example.test`;
  await personal.page.locator('[name=name]').fill('새로운 대표');
  await personal.page.locator('[name=email]').fill(signupEmail);
  const signupPassword = 'Signup!' + randomUUID();
  await personal.page.locator('[name=password]').fill(signupPassword);
  await personal.page.locator('[name=confirm]').fill(signupPassword);
  await personal.page
    .getByRole('checkbox', { name: '전체 동의', exact: true })
    .check();
  await verifyInPage(personal.page);
  await personal.page
    .getByRole('button', { name: '다음', exact: true })
    .click();
  await personal.page.waitForURL('**/onboarding/company');
  await personal.page.getByRole('button', { name: '건너뛰기' }).click();
  await personal.page.waitForURL(root + '/');
  const account = await call(personal.ctx, '/auth/me');
  assert.ok(account.user);
  assert.equal(account.companies.length, 0);
  await personal.page
    .getByRole('link', { name: '회사 만들기', exact: true })
    .first()
    .click();
  await personal.page.locator('#company').fill('새로운 디자인 회사');
  await personal.page.getByLabel('6~10명', { exact: true }).check();
  await personal.page.screenshot({
    path: captures + '/company-create.png',
    fullPage: true,
    animations: 'disabled',
  });
  await personal.page
    .getByRole('button', { name: '회사 만들기', exact: true })
    .click();
  await personal.page.waitForURL('**/administrators');
  console.log(
    'PASS real personal signup / skip / later company creation / owner board',
  );
  // Zero-team company: build the first team through the actual role dialog.
  const freshPath = new URL(personal.page.url()).pathname.replace(
    /\/administrators$/,
    '',
  );
  const freshEmail = `fresh-admin-${randomUUID().slice(0, 8)}@example.test`;
  await call(
    personal.ctx,
    freshPath + '/admin-invitation-batches',
    'POST',
    { emails: [freshEmail], requestId: randomUUID() },
    201,
  );
  let freshMail;
  for (let i = 0; i < 20; i++) {
    freshMail = (
      await (
        await fetch(
          'http://127.0.0.1:4030/messages?email=' +
            encodeURIComponent(freshEmail),
        )
      ).json()
    ).at(-1);
    if (freshMail?.inviteUrl) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  assert.ok(freshMail?.inviteUrl);
  const freshAdmin = await context();
  const freshPassword = 'Fresh!' + randomUUID();
  await call(
    freshAdmin.ctx,
    '/admin-invitations/' +
      new URL(freshMail.inviteUrl).pathname.split('/').at(-1) +
      '/accept',
    'POST',
    {
      password: freshPassword,
      passwordConfirmation: freshPassword,
      agreements: { terms: '2026-12-03', privacy: '2026-12-03' },
    },
    201,
  );
  assert.equal(
    (await call(freshAdmin.ctx, freshPath + '/employee-management')).teams
      .length,
    0,
  );
  const freshSpace = await call(
    freshAdmin.ctx,
    freshPath + '/spaces',
    'POST',
    { name: '처음 스페이스' },
    201,
  );
  const freshWorkerEmail = `fresh-worker-${randomUUID().slice(0, 8)}@example.test`;
  const freshInvite = await call(
    freshAdmin.ctx,
    freshPath + '/invites',
    'POST',
    { email: freshWorkerEmail, role: 'member', spaceIds: [freshSpace.id] },
    201,
  );
  const freshWorker = await browser.newContext();
  await call(
    freshWorker,
    '/invites/' + freshInvite.token + '/accept',
    'POST',
    {
      email: freshWorkerEmail,
      name: '첫 팀원',
      password: 'Worker!' + randomUUID(),
    },
    201,
  );
  await freshAdmin.page.goto(root + freshPath + '/employees');
  const freshRow = freshAdmin.page
    .getByRole('row')
    .filter({ hasText: freshWorkerEmail });
  await freshRow.getByRole('button', { name: '역할 변경' }).click();
  await freshAdmin.page
    .getByLabel('업무 역할', { exact: true })
    .selectOption('leader');
  await freshAdmin.page.getByLabel('팀', { exact: true }).selectOption('new');
  await freshAdmin.page.getByLabel('새 팀 이름').fill('첫 번째 팀');
  await freshAdmin.page.getByRole('button', { name: '변경하기' }).click();
  await freshAdmin.page.getByRole('dialog').waitFor({ state: 'hidden' });
  await freshRow.getByText('팀장', { exact: true }).waitFor();
  assert.equal(
    (await call(freshAdmin.ctx, freshPath + '/employee-management')).teams[0]
      .name,
    '첫 번째 팀',
  );
  console.log(
    'PASS zero-team company creates its first team and promotes leader through UI',
  );
  assert.deepEqual(errors, []);
  console.log('PASS page errors 0');
} finally {
  await browser.close();
}
