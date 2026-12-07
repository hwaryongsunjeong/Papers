// Browser fault injection. All service calls are intercepted: no real mail or
// signup writes, no authentication bucket consumption. Real APIs are tested separately.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const origin = 'http://localhost:3960';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const cors = {
  'access-control-allow-origin': origin,
  'access-control-allow-credentials': 'true',
  'access-control-allow-headers': 'content-type,x-csrf-token',
  'access-control-allow-methods': 'GET,POST',
};
const json = (route, status, body) =>
  route.fulfill({
    status,
    headers: cors,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
const proof = (
  state,
  email = 'recovery@example.test',
  id = '11111111-1111-4111-8111-111111111111',
) => ({
  state,
  email,
  challengeId: id,
  expiresAt: new Date(Date.now() + 600000).toISOString(),
  resendAfter: new Date(Date.now() - 1000).toISOString(),
  verifiedUntil: new Date(Date.now() + 1800000).toISOString(),
  delivery: 'smtp',
});
const errors = [],
  failures = [];
async function context(handler) {
  const ctx = await browser.newContext();
  await ctx.route(/:(4010|4020)\//, async (r) => {
    if (r.request().method() === 'OPTIONS')
      return r.fulfill({ status: 204, headers: cors });
    const path = new URL(r.request().url()).pathname;
    if (path === '/v1/auth/me')
      return json(r, 200, { user: null, csrfToken: 'fixture' });
    return handler(r, path);
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => errors.push(e.message));
  return { ctx, page };
}
async function check(name, run) {
  try {
    await run();
    console.log('PASS ' + name);
  } catch (e) {
    failures.push(name + ': ' + e.message);
    console.error('FAIL ' + name);
  }
}
async function company(page) {
  await page.goto(origin + '/signup');
  await page.locator('[name=name]').fill('복구 확인');
  await page.locator('[name=email]').fill('recovery@example.test');
  await page.locator('[name=password]').fill('Fixture-password-27');
  await page.locator('[name=confirm]').fill('Fixture-password-27');
  await page.getByLabel('전체 동의', { exact: true }).check();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.getByRole('button', { name: '다음', exact: true }).click();
  await page.locator('[name=company]').fill('복구 회사');
}
try {
  await check(
    'verify-email sends the displayed draft email when server flow is absent',
    async () => {
      let sent;
      const { ctx, page } = await context((r, p) => {
        if (p.endsWith('/email/status')) return json(r, 200, { state: 'none' });
        if (p.endsWith('/email/request')) {
          sent = r.request().postDataJSON();
          return json(r, 202, proof('pending', sent.email));
        }
        return json(r, 404, {});
      });
      try {
        await ctx.addInitScript(() =>
          sessionStorage.setItem(
            'pb-signup-preview',
            JSON.stringify({
              name: '초안',
              email: 'draft@example.test',
              agreements: [true, true],
            }),
          ),
        );
        await page.goto(origin + '/verify-email');
        await page.getByText('draft@example.test', { exact: true }).waitFor();
        await page
          .getByRole('button', { name: '인증번호 받기', exact: true })
          .click();
        await page.getByLabel('인증번호 1번째 자리', { exact: true }).waitFor();
        assert.equal(sent.email, 'draft@example.test');
      } finally {
        await ctx.close();
      }
    },
  );
  for (const failure of [
    'response-and-cookie-loss',
    '410-after-consumption',
    'already-consumed',
  ]) {
    await check(
      failure + ' offers login without resubmitting signup',
      async () => {
        let state = 'verified',
          posts = 0;
        const { ctx, page } = await context((r, p) => {
          if (p.endsWith('/email/status')) return json(r, 200, proof(state));
          if (p === '/v1/auth/signup') {
            posts++;
            state = 'consumed';
            return failure === '410-after-consumption'
              ? json(r, 410, {
                  code: 'EMAIL_VERIFICATION_EXPIRED',
                  message: '만료',
                })
              : r.abort('connectionreset');
          }
          return json(r, 404, {});
        });
        try {
          await company(page);
          if (failure === 'already-consumed') {
            state = 'consumed';
            await page.evaluate(() => window.dispatchEvent(new Event('focus')));
            await page
              .getByRole('button', { name: '가입 결과 확인', exact: true })
              .click();
          } else
            await page
              .getByRole('button', { name: '회사 만들기', exact: true })
              .click();
          await page
            .getByText(
              /^가입이 완료됐을 수 있어요\. 가입한 이메일로 로그인해 주세요/,
            )
            .waitFor();
          const login = page.getByRole('link', {
            name: '기존 계정으로 로그인',
            exact: true,
          });
          await login.waitFor();
          assert.equal(posts, failure === 'already-consumed' ? 0 : 1);
          await page.locator('form').evaluate((f) => f.requestSubmit());
          assert.equal(posts, failure === 'already-consumed' ? 0 : 1);
          await login.click();
          await page.waitForURL('**/login');
        } finally {
          await ctx.close();
        }
      },
    );
  }
  for (const initial of ['none', 'pending']) {
    await check(
      'delivery failure replaces ' + initial + ' UI with failed cooldown',
      async () => {
        let state = initial;
        const { ctx, page } = await context((r, p) => {
          if (p.endsWith('/email/status'))
            return json(
              r,
              200,
              state === 'none'
                ? { state }
                : state === 'failed'
                  ? {
                      ...proof('failed'),
                      resendAfter: new Date(Date.now() + 60000).toISOString(),
                    }
                  : proof('pending'),
            );
          if (p.endsWith('/email/request')) {
            state = 'failed';
            return json(r, 503, {
              code: 'MAIL_UNAVAILABLE',
              message: '메일 발송 실패',
            });
          }
          return json(r, 404, {});
        });
        try {
          await ctx.addInitScript(() =>
            sessionStorage.setItem(
              'pb-signup-preview',
              JSON.stringify({
                name: '초안',
                email: 'recovery@example.test',
                agreements: [true, true],
              }),
            ),
          );
          await page.goto(origin + '/verify-email');
          await page
            .getByRole('button', {
              name:
                initial === 'pending' ? '인증번호 다시 받기' : '인증번호 받기',
              exact: true,
            })
            .click();
          await page.getByText('메일 발송 실패', { exact: true }).waitFor();
          await page
            .getByRole('button', { name: /다시 받기 · \d+초/ })
            .waitFor();
          assert(
            await page
              .getByRole('button', { name: /다시 받기 · \d+초/ })
              .isDisabled(),
          );
          assert.equal(
            await page
              .getByLabel('인증번호 1번째 자리', { exact: true })
              .count(),
            0,
          );
        } finally {
          await ctx.close();
        }
      },
    );
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
