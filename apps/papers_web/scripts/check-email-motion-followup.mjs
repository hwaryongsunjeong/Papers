// All API calls mocked; no email delivery or authentication quota consumption.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const origin = process.env.PB_UI_URL || 'http://localhost:3960';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const failures = [];
async function fixture(state = 'verified') {
  const control = { state, fail: false, sends: 0, codes: [] };
  const ctx = await browser.newContext();
  await ctx.addInitScript(() =>
    sessionStorage.setItem(
      'pb-signup-preview',
      JSON.stringify({
        name: '검사',
        email: 'followup@example.test',
        agreements: [true, true],
      }),
    ),
  );
  const proof = () => ({
    state: control.state,
    email: 'followup@example.test',
    challengeId: '11111111-1111-4111-8111-111111111111',
    expiresAt: new Date(Date.now() + 600000).toISOString(),
    resendAfter: new Date(Date.now() - 1000).toISOString(),
    verifiedUntil: new Date(Date.now() + 1800000).toISOString(),
    delivery: 'smtp',
  });
  await ctx.route(/:(4010|4020)\//, async (r) => {
    const headers = {
      'access-control-allow-origin': origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,x-csrf-token',
      'access-control-allow-methods': 'GET,POST',
    };
    const json = (body) =>
      r.fulfill({
        status: 200,
        headers,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    if (r.request().method() === 'OPTIONS')
      return r.fulfill({ status: 204, headers });
    const path = new URL(r.request().url()).pathname;
    if (path.endsWith('/auth/me'))
      return json({ user: null, csrfToken: 'fixture' });
    if (path.endsWith('/email/status'))
      return control.fail ? r.abort() : json(proof());
    if (path.endsWith('/email/request')) {
      control.sends++;
      control.state = 'pending';
      return json(proof());
    }
    if (path.endsWith('/email/verify')) {
      control.codes.push(r.request().postDataJSON().code);
      control.state = 'verified';
      return json(proof());
    }
    return json({});
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { page, ctx, control, errors };
}
async function check(name, run) {
  try {
    await run();
    console.log('PASS ' + name);
  } catch (e) {
    failures.push(name + ': ' + e.message);
  }
}
try {
  for (const recovery of ['click', 'focus'])
    await check(
      'status failure recovery via ' + recovery + ' never sends',
      async () => {
        const { ctx, page, control, errors } = await fixture();
        try {
          control.fail = true;
          await page.goto(origin + '/signup');
          await page.locator('form [role=alert]').waitFor();
          if (recovery === 'click') {
            // A second failed status check must also leave the proof intact on server.
            await page
              .getByRole('button', { name: '인증하기', exact: true })
              .click();
            await page.locator('form [role=alert]').waitFor();
            assert.equal(control.sends, 0);
          }
          control.fail = false;
          if (recovery === 'focus')
            await page.evaluate(() => window.dispatchEvent(new Event('focus')));
          else
            await page
              .getByRole('button', { name: '인증하기', exact: true })
              .click();
          await page
            .getByRole('button', { name: '인증완료', exact: true })
            .waitFor();
          assert.equal(control.sends, 0);
          assert.equal(await page.locator('form [role=alert]').count(), 0);
          assert.equal(
            await page.locator('[name=email]').getAttribute('aria-invalid'),
            'false',
          );
          assert.equal(new URL(page.url()).pathname, '/signup');
          assert.deepEqual(errors, []);
        } finally {
          await ctx.close();
        }
      },
    );
  for (const state of ['verified', 'pending'])
    await check('edited email reuses server ' + state + ' proof', async () => {
      const { ctx, page, control } = await fixture(state);
      try {
        await page.goto(origin + '/signup');
        await page.locator('[name=email]').fill('other@example.test');
        await page.locator('[name=email]').fill('followup@example.test');
        await page
          .getByRole('button', { name: '인증하기', exact: true })
          .click();
        if (state === 'verified')
          await page
            .getByRole('button', { name: '인증완료', exact: true })
            .waitFor();
        else {
          await page.waitForURL('**/verify-email');
          await page
            .getByLabel('인증번호 1번째 자리', { exact: true })
            .waitFor();
        }
        assert.equal(control.sends, 0);
      } finally {
        await ctx.close();
      }
    });
  await check(
    'OTP click correction, guide targets, disabled selection',
    async () => {
      const { ctx, page, control, errors } = await fixture('pending');
      try {
        await page.goto(origin + '/verify-email');
        const digit = (n) =>
          page.getByLabel(`인증번호 ${n}번째 자리`, { exact: true });
        await digit(1).fill('1');
        await digit(2).fill('2');
        await digit(1).click();
        await digit(1).click({ position: { x: 30, y: 20 } });
        await page.keyboard.type('7');
        assert.equal(await digit(1).inputValue(), '7');
        assert.equal(await digit(2).inputValue(), '2');
        assert.equal(control.codes.length, 0);
        await page
          .getByRole('button', { name: /알아보기/ })
          .first()
          .click();
        await page.getByText('인증번호 입력', { exact: true }).waitFor();
        assert.ok(
          !(await page.locator('.driver-popover').innerText()).includes(
            '프리뷰',
          ),
        );
        await page.keyboard.press('Escape');
        await digit(1).fill('12345');
        await page.keyboard.type('6');
        await page.locator('.pb-otp-digits[data-verified=true]').waitFor();
        const selection = await digit(6).evaluate((el) => ({
          start: el.selectionStart,
          end: el.selectionEnd,
          color: getComputedStyle(el, '::selection').backgroundColor,
        }));
        assert.ok(
          selection.start === selection.end ||
            selection.color === 'rgba(0, 0, 0, 0)',
          'disabled selection must not remain highlighted',
        );
        assert.deepEqual(control.codes, ['123456']);
        assert.deepEqual(errors, []);
      } finally {
        await ctx.close();
      }
    },
  );
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
