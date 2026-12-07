// Mocked browser acceptance: no email sends or authentication limit consumption.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const origin = process.env.PB_UI_URL || 'http://localhost:3960';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const failures = [];
async function fixture(
  width = 1440,
  reducedMotion = 'no-preference',
  loseVerify = false,
) {
  const ctx = await browser.newContext({
    viewport: { width, height: 1000 },
    reducedMotion,
  });
  let proof = { state: 'none' },
    requests = 0,
    attempts = 0;
  const errors = [];
  await ctx.route(/:(4010|4020)\//, async (r) => {
    const headers = {
      'access-control-allow-origin': origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,x-csrf-token',
      'access-control-allow-methods': 'GET,POST',
    };
    const reply = (status, body) =>
      r.fulfill({
        status,
        headers,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    if (r.request().method() === 'OPTIONS')
      return r.fulfill({ status: 204, headers });
    const path = new URL(r.request().url()).pathname;
    if (path.endsWith('/auth/me'))
      return reply(200, { user: null, csrfToken: 'fixture' });
    if (path.endsWith('/email/status')) return reply(200, proof);
    if (path.endsWith('/email/request')) {
      requests++;
      const { email } = r.request().postDataJSON();
      if (email === 'duplicate@example.test')
        return reply(409, {
          code: 'ALREADY_EXISTS',
          message: '이미 가입한 이메일이에요. 기존 계정으로 로그인해 주세요.',
        });
      proof = {
        state: 'pending',
        email,
        challengeId: '11111111-1111-4111-8111-111111111111',
        expiresAt: new Date(Date.now() + 600000).toISOString(),
        resendAfter: new Date(Date.now() + 60000).toISOString(),
        delivery: 'smtp',
      };
      return reply(202, proof);
    }
    if (path.endsWith('/email/verify')) {
      attempts++;
      if (r.request().postDataJSON().code !== '056022')
        return reply(400, {
          code: 'EMAIL_CODE_INVALID',
          message: '인증번호가 일치하지 않아요. 다시 확인해 주세요.',
        });
      proof = {
        ...proof,
        state: 'verified',
        verifiedUntil: new Date(Date.now() + 1800000).toISOString(),
      };
      if (loseVerify) return r.abort('connectionreset');
      return reply(200, proof);
    }
    return reply(404, {});
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(origin + '/signup');
  await page.locator('[name=name]').fill('이승열');
  await page.locator('[name=email]').fill('motion@example.test');
  await page.locator('[name=password]').fill('Fixture-password-27');
  await page.locator('[name=confirm]').fill('Fixture-password-27');
  await page.getByLabel('전체 동의', { exact: true }).check();
  return { ctx, page, errors, counts: () => ({ requests, attempts }) };
}
try {
  for (const [width, motion] of [
    [1440, 'no-preference'],
    [390, 'no-preference'],
    [320, 'reduce'],
  ]) {
    const { ctx, page, errors, counts } = await fixture(width, motion);
    try {
      const email = await page.locator('[name=email]').boundingBox();
      const trigger = page.getByRole('button', {
        name: '인증하기',
        exact: true,
      });
      const button = await trigger.boundingBox();
      assert.ok(
        Math.abs(email.y - button.y) < 8 && button.x > email.x,
        'verify action must sit beside email',
      );
      assert.ok(
        await page
          .getByRole('button', { name: '다음', exact: true })
          .isDisabled(),
      );
      await trigger.click();
      await page.waitForURL('**/verify-email');
      const digits = page.getByRole('textbox', {
        name: /인증번호 \d번째 자리/,
      });
      await digits.first().waitFor();
      assert.equal(await digits.count(), 6);
      await digits.first().fill('05602');
      await page.waitForFunction(
        () =>
          getComputedStyle(document.querySelector('.pb-otp-page')).opacity ===
          '1',
      );
      await page.screenshot({ path: `/tmp/pb-email-pending-${width}.png` });
      await digits.first().fill('999999');
      await page.locator('.pb-otp-digits[data-invalid=true]').waitFor();
      assert.match(
        await page.locator('#otp-feedback [role=alert]').innerText(),
        /일치하지/,
      );
      assert.equal(counts().attempts, 1);
      if (width === 1440) {
        await digits.first().evaluate((el) => {
          const clipboardData = new DataTransfer();
          clipboardData.setData('text/plain', '05 60 22');
          el.dispatchEvent(
            new ClipboardEvent('paste', {
              clipboardData,
              bubbles: true,
              cancelable: true,
            }),
          );
        });
      } else if (width === 390) {
        await digits.first().focus();
        await page.keyboard.type('056022');
      } else await digits.first().fill('056022');
      if (motion !== 'reduce') {
        await page.locator('.pb-otp-success[data-complete=true]').waitFor();
        assert.ok(await digits.first().isDisabled());
        await page.waitForFunction(
          () =>
            getComputedStyle(document.querySelector('.pb-otp-check'))
              .strokeDashoffset === '0px',
        );
        await page.screenshot({ path: `/tmp/pb-email-success-${width}.png` });
      }
      await page.waitForURL('**/signup');
      await page
        .getByRole('button', { name: '인증완료', exact: true })
        .waitFor();
      assert.equal(
        await page.locator('[name=password]').inputValue(),
        'Fixture-password-27',
      );
      assert.equal(
        await page.locator('[name=confirm]').inputValue(),
        'Fixture-password-27',
      );
      assert.equal(await page.locator('[name=name]').inputValue(), '이승열');
      assert.ok(
        await page.getByLabel('전체 동의', { exact: true }).isChecked(),
      );
      assert.ok(
        await page
          .getByRole('button', { name: '다음', exact: true })
          .isEnabled(),
      );
      assert.equal(counts().requests, 1);
      assert.equal(counts().attempts, 2);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const storage = await page.evaluate(() =>
        JSON.stringify({ ...localStorage, ...sessionStorage }),
      );
      assert.ok(
        !storage.includes('Fixture-password-27'),
        'password must stay in memory',
      );
      await page.screenshot({
        path: `/tmp/pb-email-signup-${width}.png`,
        animations: 'disabled',
      });
      await page.locator('[name=email]').fill('duplicate@example.test');
      await page.getByRole('button', { name: '인증하기', exact: true }).click();
      await page
        .getByText('이미 가입한 이메일이에요.', { exact: true })
        .waitFor();
      assert.ok(
        await page
          .getByRole('button', { name: '인증하기', exact: true })
          .isDisabled(),
      );
      assert.equal(
        await page
          .getByRole('link', { name: '기존 계정으로 로그인', exact: true })
          .count(),
        0,
      );
      assert.deepEqual(errors, []);
      console.log(
        `PASS ${width}px ${motion}: OTP error/success, return, memory, duplicate`,
      );
    } catch (e) {
      failures.push(`${width}px: ${e.stack}`);
    } finally {
      await ctx.close();
    }
  }
  {
    const { ctx, page, errors, counts } = await fixture(
      1440,
      'no-preference',
      true,
    );
    try {
      await page.getByRole('button', { name: '인증하기', exact: true }).click();
      await page.waitForURL('**/verify-email');
      await page
        .getByLabel('인증번호 1번째 자리', { exact: true })
        .fill('056022');
      await page.locator('.pb-otp-digits[data-invalid=true]').waitFor();
      await page
        .getByRole('button', { name: '상태 확인', exact: true })
        .click();
      await page
        .locator('.pb-otp-digits[data-verified=true][data-invalid=false]')
        .waitFor();
      await page.waitForURL('**/signup');
      assert.equal(counts().attempts, 1);
      assert.deepEqual(errors, []);
      console.log(
        'PASS lost verification response recovers to gray success without another verify POST',
      );
    } catch (e) {
      failures.push(e.stack);
    } finally {
      await ctx.close();
    }
  }
  {
    const { ctx, page, errors } = await fixture();
    let release, arrived;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const waiting = new Promise((resolve) => {
      arrived = resolve;
    });
    await page.route('**/v1/auth/signup/email/request', async (r) => {
      arrived();
      await gate;
      await r.fallback();
    });
    try {
      await page.getByRole('button', { name: '인증하기', exact: true }).click();
      await waiting;
      assert.ok(await page.locator('[name=email]').isDisabled());
      await page.getByRole('link', { name: '로그인', exact: true }).click();
      await page.waitForURL('**/login');
      const response = page.waitForResponse(
        (r) =>
          r.url().endsWith('/email/request') && r.request().method() === 'POST',
      );
      release();
      await response;
      await page.waitForTimeout(250);
      assert.equal(new URL(page.url()).pathname, '/login');
      assert.deepEqual(errors, []);
      console.log(
        'PASS late send response cannot navigate after leaving signup',
      );
    } catch (e) {
      failures.push(e.stack);
    } finally {
      release();
      await ctx.close();
    }
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
