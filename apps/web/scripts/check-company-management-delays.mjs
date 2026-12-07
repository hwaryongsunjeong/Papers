import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const fixture = JSON.parse(
  await readFile('/tmp/pb-owner-ui-fixture.json', 'utf8'),
);
const root = 'http://localhost:3960',
  base = '/companies/' + fixture.companyId;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const failures = [];
async function check(label, state, action) {
  const ctx = await browser.newContext({ storageState: state });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ctx.route(/:(4010|4020)\//, (route) =>
    ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method())
      ? route.fallback()
      : route.abort(),
  );
  try {
    await action(page, ctx);
    assert.deepEqual(errors, []);
    console.log('PASS ' + label);
  } catch (error) {
    failures.push(label);
    console.error('FAIL ' + label + ': ' + error.message);
  } finally {
    await ctx.close();
  }
}
try {
  for (const status of [409, 200])
    await check(
      'focus after ' + status + ' and slow refresh',
      fixture.owner,
      async (page, ctx) => {
        let submitted = false;
        await ctx.route(
          '**/v1' + base + '/administrators?**',
          async (route) => {
            if (submitted)
              await new Promise((resolve) => setTimeout(resolve, 600));
            await route.fallback();
          },
        );
        await ctx.route(
          '**/v1' + base + '/administrators/*/status',
          (route) => {
            if (route.request().method() === 'OPTIONS') return route.fallback();
            submitted = true;
            return route.fulfill({
              status,
              json:
                status === 409
                  ? { code: 'VERSION_CONFLICT', message: '정보 변경' }
                  : { ok: true },
            });
          },
        );
        await page.goto(root + base + '/administrators');
        const trigger = page
          .getByRole('row')
          .filter({ hasText: fixture.adminEmails[0] })
          .getByRole('button', { name: '비활성화', exact: true });
        await trigger.press('Enter');
        await page
          .getByRole('dialog')
          .getByRole('button', { name: '변경하기' })
          .press('Enter');
        await page
          .getByRole(status === 409 ? 'alert' : 'status')
          .filter({
            hasText: status === 409 ? '최신 목록' : '변경 사항을 저장',
          })
          .waitFor();
        await page.getByRole('dialog').waitFor({ state: 'hidden' });
        const handle = await trigger.elementHandle();
        await page.waitForFunction(
          (el) => document.activeElement === el,
          handle,
          { timeout: 2000 },
        );
        assert.equal(await trigger.isDisabled(), false);
      },
    );
  await check(
    'space selection waits for first response',
    fixture.admin,
    async (page, ctx) => {
      let release;
      const gate = new Promise((resolve) => {
        release = resolve;
      });
      await ctx.route('**/v1' + base + '/spaces', async (route) => {
        await gate;
        await route.fallback().catch(() => {});
      });
      try {
        await page.goto(root + base + '/employees');
        const move = page
          .getByRole('button', { name: '스페이스 이동', exact: true })
          .first();
        await move.waitFor();
        assert.equal(
          await move.isDisabled(),
          true,
          'move cannot open with unloaded options',
        );
        await page
          .getByRole('status')
          .filter({ hasText: '스페이스를 불러오고 있어요' })
          .waitFor();
        assert.equal(await page.getByRole('dialog').count(), 0);
        release();
        await move.click();
        const dialog = page.getByRole('dialog');
        assert.ok(
          (await dialog
            .getByLabel('이동할 스페이스')
            .locator('option')
            .count()) > 1,
          'first open contains loaded choices',
        );
        const current = dialog.getByLabel('현재 스페이스');
        assert.ok(
          (await current.locator('option:checked').textContent()).trim(),
          'current selection has a name',
        );
        await dialog.getByRole('button', { name: '취소', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' });
        assert.equal(
          await move.evaluate((el) => el === document.activeElement),
          true,
        );
      } finally {
        release();
      }
    },
  );
} finally {
  await browser.close();
}
assert.deepEqual(failures, [], 'delay regression cases');
