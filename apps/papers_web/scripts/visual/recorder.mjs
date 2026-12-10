import { mkdirSync, existsSync } from 'node:fs';
import { output, writeJSON, readJSON } from './environment.mjs';
export const controlSelector =
  ':is(a[href],button,input:not([type=hidden]),textarea,select,[role=tab],[role=combobox],summary,[contenteditable=true]):not([inert] *)';
export function recorder(phase, suite = 'flows') {
  const dir = `${output}/${phase}`;
  mkdirSync(dir, { recursive: true });
  const manifest = existsSync(`${dir}/${suite}-manifest.json`)
      ? readJSON(`${dir}/${suite}-manifest.json`).filter(
          (x) => !x.key.endsWith('-failure'),
        )
      : [],
    failures = [];
  const save = () => {
    writeJSON(`${dir}/${suite}-manifest.json`, manifest);
    writeJSON(`${dir}/${suite}-failures.json`, failures);
  };
  async function capture(page, key, state = key) {
    await page.waitForTimeout(250);
    await page.waitForFunction(
      () =>
        !document.querySelector(
          '[aria-label="콘텐츠 로딩"][aria-busy="true"], [aria-label="문서 본문 로딩"][aria-busy="true"]',
        ),
      undefined,
      { timeout: 30000 },
    );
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
    const item = {
      key,
      url: new URL(page.url()).pathname,
      state,
      width: page.viewportSize().width,
    };
    await page.screenshot({
      path: `${dir}/${key}.png`,
      animations: 'disabled',
      caret: 'hide',
      timeout: 15000,
    });
    writeJSON(`${dir}/${key}.json`, { ...item, controls });
    const prior = manifest.findIndex((x) => x.key === key);
    if (prior >= 0) manifest[prior] = item;
    else manifest.push(item);
    save();
  }
  async function inspect(page, prefix, scope = page) {
    const targets = scope.locator(controlSelector),
      count = await targets.count();
    for (let i = 0; i < count; i++) {
      const t = targets.nth(i);
      if (!(await t.isVisible())) continue;
      await t.scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      const r = await t.boundingBox(),
        { width, height } = page.viewportSize();
      if (
        !r ||
        r.x >= width ||
        r.y >= height ||
        r.x + r.width <= 0 ||
        r.y + r.height <= 0
      )
        continue;
      await page.mouse.move(
        Math.max(1, Math.min(width - 1, r.x + r.width / 2)),
        Math.max(1, Math.min(height - 1, r.y + r.height / 2)),
      );
      await capture(page, `${prefix}-hover-${i}`);
      await page.mouse.move(0, 0);
    }
    const boxes = scope.getByRole('combobox');
    for (let i = 0; i < (await boxes.count()); i++) {
      const b = boxes.nth(i);
      if (
        !(await b.isVisible()) ||
        !(await b.isEnabled()) ||
        (await b.evaluate((e) => !!e.closest('[inert]')))
      )
        continue;
      if (await b.evaluate((e) => e.tagName === 'SELECT')) continue;
      await b.click();
      await capture(page, `${prefix}-select-${i}`);
      await page.keyboard.press('Escape');
    }
  }
  return { capture, inspect, failures, save };
}
