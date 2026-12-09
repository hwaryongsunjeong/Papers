import { mkdirSync, existsSync } from 'node:fs';
import {
  chromium,
  executablePath,
  origin,
  output,
  writeJSON,
  readJSON,
  createPage,
  settle,
} from './environment.mjs';
import { routeCases, removedRoutes } from './cases.mjs';
const phase = process.argv[2] || 'before',
  dir = `${output}/${phase}`;
mkdirSync(dir, { recursive: true });
// Reuse the original route list after deleting route source files.
const casesFile = `${output}/cases.json`;
if (phase === 'before' && !existsSync(casesFile))
  writeJSON(casesFile, routeCases);
const cases = readJSON(casesFile),
  browser = await chromium.launch({ executablePath });
const manifest = existsSync(`${dir}/manifest.json`)
    ? readJSON(`${dir}/manifest.json`)
    : [],
  failures = existsSync(`${dir}/failures.json`)
    ? readJSON(`${dir}/failures.json`)
    : [];
const selected = process.env.PAPERS_VISUAL_CASES?.split(',');
const selectedKeys = process.env.PAPERS_VISUAL_KEYS?.split(',');
const widths = (process.env.PAPERS_VISUAL_WIDTHS || '1366,1920,390')
  .split(',')
  .map(Number);
const controlSelector =
  ':is(a[href],button,input:not([type=hidden]),textarea,select,[role=tab],[role=combobox],summary,[contenteditable=true]):not([inert] *)';
async function capture(page, key, state, url, width) {
  if (selectedKeys && !selectedKeys.includes(key)) return;
  await page.waitForTimeout(90);
  const controls = await page.locator(controlSelector).evaluateAll((es) =>
    es
      .filter((e) => e.getClientRects().length)
      .map((e) => {
        const r = e.getBoundingClientRect(),
          s = getComputedStyle(e);
        return {
          tag: e.tagName,
          role: e.getAttribute('role'),
          name: (
            e.getAttribute('aria-label') ||
            e.textContent ||
            e.getAttribute('placeholder') ||
            ''
          )
            .trim()
            .slice(0, 120),
          href: e.getAttribute('href'),
          disabled: e.matches(':disabled'),
          expanded: e.getAttribute('aria-expanded'),
          checked: e.getAttribute('aria-checked'),
          rect: [r.x, r.y, r.width, r.height].map(
            (n) => Math.round(n * 100) / 100,
          ),
          style: [
            s.color,
            s.backgroundColor,
            s.borderColor,
            s.borderRadius,
            s.fontSize,
            s.fontWeight,
            s.padding,
            s.gap,
            s.boxShadow,
            s.transform,
          ],
        };
      }),
  );
  await page.screenshot({
    path: `${dir}/${key}.png`,
    animations: 'disabled',
    caret: 'hide',
    timeout: 15000,
  });
  writeJSON(`${dir}/${key}.json`, { url, state, width, controls });
  const item = { key, url, state, width },
    prior = manifest.findIndex((x) => x.key === key);
  if (prior >= 0) manifest[prior] = item;
  else manifest.push(item);
}
async function controls(page, prefix, url, width) {
  const tabs = await page.getByRole('tab').count();
  for (let i = 0; i < tabs; i++) {
    const t = page.getByRole('tab').nth(i);
    if ((await t.isVisible()) && (await t.isEnabled())) {
      await t.click();
      await page.waitForTimeout(150);
      await capture(page, `${prefix}-tab-${i}`, `tab ${i}`, url, width);
    }
  }
  const comboboxes = await page.getByRole('combobox').count();
  for (let i = 0; i < comboboxes; i++) {
    const box = page.getByRole('combobox').nth(i);
    if (
      !(await box.isVisible()) ||
      !(await box.isEnabled()) ||
      (await box.evaluate((e) => !!e.closest('[inert]')))
    )
      continue;
    if (await box.evaluate((e) => e.tagName === 'SELECT')) {
      await box.focus();
      await capture(
        page,
        `${prefix}-select-${i}`,
        `native select ${i}`,
        url,
        width,
      );
      continue;
    }
    await box.click();
    await page.waitForTimeout(160);
    await capture(
      page,
      `${prefix}-select-${i}`,
      `select open ${i}`,
      url,
      width,
    );
    await page.keyboard.press('Escape');
  }
  await page.mouse.move(0, 0);
}
try {
  const jobs = cases
    .filter((c) => !selected || selected.includes(c.id))
    .flatMap((c) => widths.map((width) => ({ c, width })))
    .filter(
      ({ c, width }) =>
        !selectedKeys ||
        selectedKeys.some((key) => key.startsWith(`${c.id}-${width}-`)),
    );
  async function worker() {
    while (jobs.length) {
      const { c, width } = jobs.shift();
      for (let f = failures.length - 1; f >= 0; f--)
        if (failures[f].id === c.id && failures[f].width === width)
          failures.splice(f, 1);
      const prefix = `${c.id}-${width}`,
        { context, page } = await createPage(
          browser,
          width,
          c.role,
          c.department,
        );
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      try {
        const response = await page.goto(origin + c.url, {
          waitUntil: 'domcontentloaded',
          timeout: 60000,
        });
        if (c.url === '/departments/service/documents')
          await page.waitForURL('**/documents/templates');
        await settle(page);
        await capture(page, prefix + '-initial', 'initial', c.url, width);
        if (phase !== 'before' && removedRoutes.includes(c.url)) {
          if (response.status() !== 404)
            throw Error('removed route is not 404');
          continue;
        }
        await page
          .locator('[data-app-main]')
          .evaluateAll((es) =>
            es.forEach((e) => e.scrollTo(0, e.scrollHeight)),
          );
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(200);
        await capture(page, prefix + '-bottom', 'bottom', c.url, width);
        await page
          .locator('[data-app-main]')
          .evaluateAll((es) => es.forEach((e) => e.scrollTo(0, 0)));
        await page.evaluate(() => scrollTo(0, 0));
        // Keep the loading frames above, then enumerate controls only after
        // generated recommendation buttons have joined the document.
        if (c.url === '/spaces/demo/omok?state=loading')
          await page.waitForFunction(() =>
            [...document.querySelectorAll('button')].some(
              (button) =>
                button.textContent?.trim() === '저장' && !button.disabled,
            ),
          );
        if (
          width === 1366 &&
          (!selectedKeys ||
            selectedKeys.some(
              (key) =>
                key.startsWith(prefix) &&
                !key.endsWith('-initial') &&
                !key.endsWith('-bottom'),
            ))
        ) {
          // Record every rendered hover target independently; no action is submitted.
          const targets = page.locator(controlSelector),
            count = await targets.count();
          await targets.evaluateAll((es) =>
            es.forEach((e, i) =>
              e.setAttribute('data-visual-hover', String(i)),
            ),
          );
          for (let i = 0; i < count; i++) {
            const target = page.locator(`[data-visual-hover="${i}"]`);
            if (!(await target.isVisible())) continue;
            await target.scrollIntoViewIfNeeded();
            // Scroll handlers dismiss hover previews; let that update finish
            // before moving the pointer onto the next item.
            await page.waitForTimeout(150);
            const r = await target.boundingBox();
            if (
              !r ||
              r.x >= width ||
              r.y >= page.viewportSize().height ||
              r.x + r.width <= 0 ||
              r.y + r.height <= 0
            )
              continue;
            await page.mouse.move(
              Math.max(1, Math.min(width - 1, r.x + r.width / 2)),
              Math.max(
                1,
                Math.min(page.viewportSize().height - 1, r.y + r.height / 2),
              ),
            );
            await page.waitForTimeout(170);
            await capture(
              page,
              `${prefix}-hover-${i}`,
              `hover ${i}`,
              c.url,
              width,
            );
            await page.mouse.move(0, 0);
            await page.waitForTimeout(190);
          }
          await controls(page, prefix, c.url, width);
        }
        if (errors.length)
          failures.push({
            id: c.id,
            width,
            url: c.url,
            errors,
            kind: 'baseline-runtime',
          });
        console.log('RECORDED', prefix, c.url);
      } catch (e) {
        failures.push({
          id: c.id,
          width,
          url: c.url,
          error: e.message,
          kind: 'capture',
        });
        console.log('FAILED', prefix, e.message.split('\n')[0]);
      } finally {
        await context.close();
        writeJSON(`${dir}/manifest.json`, manifest);
        writeJSON(`${dir}/failures.json`, failures);
      }
    }
  }
  await Promise.all(
    Array.from({ length: Number(process.env.PAPERS_VISUAL_WORKERS || 4) }, () =>
      worker(),
    ),
  );
} finally {
  await browser.close();
}
console.log(JSON.stringify({ captures: manifest.length, failures }, null, 2));
if (failures.some((f) => f.kind === 'capture')) process.exitCode = 1;
