import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import {
  mailbox,
  verifyInPage,
} from '../../identity/scripts/email-fixture.mjs';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const origin = 'http://localhost:3960';
const errors = [];
mkdirSync('/tmp/pb-email-ui', { recursive: true });
try {
  const ctx = await browser.newContext({
      viewport: { width: 1440, height: 1080 },
    }),
    page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(origin + '/signup');
  const email = `ui-mail-${randomUUID()}@example.test`,
    password = 'Pb!' + randomUUID();
  await page.locator('[name=name]').fill('이메일 인증 확인');
  await page.locator('[name=email]').fill(email);
  await page.locator('[name=password]').fill(password);
  await page.locator('[name=confirm]').fill(password);
  await page.getByLabel('전체 동의', { exact: true }).check();
  assert(
    await page.getByRole('button', { name: '다음', exact: true }).isDisabled(),
  );
  await page.locator('form').evaluate((f) => f.requestSubmit());
  assert.equal(new URL(page.url()).pathname, '/signup');
  await verifyInPage(page);
  assert(
    await page.getByRole('button', { name: '다음', exact: true }).isEnabled(),
  );
  await page.screenshot({
    path: '/tmp/pb-email-ui/verified-desktop.png',
    fullPage: true,
  });
  await page.locator('[name=email]').fill('changed-' + email);
  assert(
    await page.getByRole('button', { name: '다음', exact: true }).isDisabled(),
  );
  assert.equal(
    await page.getByRole('button', { name: '인증완료', exact: true }).count(),
    0,
  );
  console.log(
    'PASS next/submit locked before verification; email editing immediately clears verification',
  );
  await page.goto(origin + '/verify-email');
  await page.getByText(email, { exact: true }).waitFor();
  await page.getByText('이메일 인증 완료', { exact: true }).waitFor();
  assert.equal(
    await page.getByRole('button', { name: '인증했어요', exact: true }).count(),
    0,
  );
  console.log(
    'PASS verify-email reads actual cookie-owned state; no fake confirmation',
  );
  await page.goto(origin + '/signup');
  const delayedEmail = `delayed-${randomUUID()}@example.test`;
  await page.locator('[name=email]').fill(delayedEmail);
  let release, arrived;
  const waiting = new Promise((r) => (arrived = r)),
    gate = new Promise((r) => (release = r));
  await page.route('**/v1/auth/signup/email/request', async (route) => {
    const result = await route.fetch();
    arrived();
    await gate;
    await route.fulfill({ response: result });
  });
  await page.getByRole('button', { name: '인증하기', exact: true }).click();
  await waiting;
  assert.ok(await page.locator('[name=email]').isDisabled());
  assert.ok(await page.locator('[name=password]').isDisabled());
  release();
  await page.waitForURL('**/verify-email');
  console.log(
    'PASS pending delivery locks signup fields and preserves the requested email',
  );
  await page.unroute('**/v1/auth/signup/email/request');
  await page.getByText(delayedEmail, { exact: true }).waitFor();
  const mail = await mailbox(delayedEmail);
  await page
    .getByLabel('인증번호 1번째 자리', { exact: true })
    .fill(mail.code === '000000' ? '111111' : '000000');
  await page
    .getByText('인증번호가 일치하지 않아요. 다시 확인해 주세요.', {
      exact: true,
    })
    .waitFor();
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `overflow ${width}`,
    );
    const input = await page
      .getByLabel('인증번호 1번째 자리', { exact: true })
      .boundingBox();
    const last = await page
      .getByLabel('인증번호 6번째 자리', { exact: true })
      .boundingBox();
    assert.ok(
      input.width >= 25 && last.x + last.width <= width && input.x < last.x,
      `digit layout ${width}`,
    );
    await page.screenshot({
      path: `/tmp/pb-email-ui/pending-${width}.png`,
      fullPage: true,
    });
  }
  const opened = ctx.waitForEvent('page');
  await page.getByRole('link', { name: /개발용 메일함 열기/ }).click();
  const box = await opened;
  await box.waitForLoadState();
  assert.equal(await box.title(), 'Papers 개발용 메일함');
  await box.close();
  assert.deepEqual(errors, []);
  console.log(
    'PASS incorrect code feedback, loopback mailbox link, 1440/390/320 layout, no page errors',
  );
} finally {
  await browser.close();
}
