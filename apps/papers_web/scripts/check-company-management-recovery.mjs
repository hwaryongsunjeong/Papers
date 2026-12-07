import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const fixture = JSON.parse(
  await readFile('/tmp/pb-owner-ui-fixture.json', 'utf8'),
);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const root = 'http://localhost:3960',
  endpoint = '/companies/' + fixture.companyId + '/administrators';
const captures = '/tmp/pb-company-management-recovery';
await mkdir(captures, { recursive: true });
try {
  const ctx = await browser.newContext({
    storageState: fixture.owner,
    viewport: { width: 1440, height: 1000 },
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let failRead = false,
    conflict = false,
    attempts = 0,
    version = 0;
  const writes = [];
  await page.route('**/v1' + endpoint + '**', async (route) => {
    const request = route.request();
    if (request.method() === 'GET') {
      if (failRead) {
        attempts++;
        return route.fulfill({
          status: 503,
          json: { code: 'UNAVAILABLE', message: '조회 검사' },
        });
      }
      const response = await route.fetch(),
        data = await response.json();
      const person = data.items.find((p) => p.id === fixture.adminId);
      if (person) {
        person.version += conflict ? 1 : 0;
        version = person.version;
      }
      return route.fulfill({ response, json: data });
    }
    writes.push(request.postDataJSON());
    conflict = true;
    return route.fulfill({
      status: 409,
      json: { code: 'VERSION_CONFLICT', message: '다른 요청이 변경했어요.' },
    });
  });
  await page.goto(root + endpoint);
  const row = page.getByRole('row').filter({ hasText: fixture.adminEmails[0] });
  const toggle = row.getByRole('switch');
  await toggle.waitFor();
  if ((await toggle.getAttribute('aria-checked')) === 'true')
    await row.getByRole('button', { name: '설정', exact: true }).click();
  else await toggle.click();
  const dialog = page.getByRole('dialog'),
    boxes = dialog.locator('input[name=spaces]');
  await boxes.first().waitFor();
  const count = await boxes.count();
  assert.ok(count >= 2);
  for (let i = 0; i < count; i++) await boxes.nth(i).uncheck();
  await boxes.first().check();
  const selected = await boxes.first().inputValue();
  failRead = true;
  await page.waitForFunction(
    () =>
      document
        .querySelector('[role=dialog]')
        ?.textContent?.includes('최신 정보를 확인하지 못했어요'),
    null,
    { timeout: 25000 },
  );
  assert.ok(attempts > 0);
  // Deliberately remove options in the harness negative control, emulating the regression.
  if (process.env.PB_PROBE_DEFECT === '1')
    await boxes.evaluateAll((nodes) => nodes.forEach((node) => node.remove()));
  assert.equal(
    await boxes.count(),
    count,
    'failed polling must not erase choices',
  );
  assert.equal(
    await boxes.first().isChecked(),
    true,
    'local selections survive polling failure',
  );
  const save = dialog.getByRole('button', { name: '변경하기', exact: true });
  assert.equal(
    await save.isDisabled(),
    true,
    'cannot save during context failure',
  );
  await dialog.locator('form').evaluate((form) => form.requestSubmit());
  assert.equal(writes.length, 0, 'programmatic submit is also guarded');
  await page.screenshot({
    path: captures + '/failed-read-selection.png',
    fullPage: true,
  });
  failRead = false;
  await dialog
    .getByRole('button', { name: '다시 불러오기', exact: true })
    .click();
  await page.waitForFunction(
    () =>
      !Array.from(document.querySelectorAll('[role=dialog] button')).find(
        (b) => b.textContent === '변경하기',
      )?.disabled,
  );
  const originalVersion = version;
  await save.click();
  await dialog.waitFor({ state: 'hidden' });
  await page.getByRole('alert').filter({ hasText: '최신 목록' }).waitFor();
  assert.deepEqual(writes[0].spaceIds, [selected]);
  assert.equal(writes[0].version, originalVersion);
  if ((await toggle.getAttribute('aria-checked')) === 'true')
    await row.getByRole('button', { name: '설정', exact: true }).click();
  else await toggle.click();
  await dialog.getByRole('button', { name: '변경하기', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(
    writes[1].version,
    originalVersion + 1,
    'reopening uses refetched version',
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS polling failure preserves selected options / saves locked / retry / 409 closes and refreshes version',
  );
} finally {
  await browser.close();
}
