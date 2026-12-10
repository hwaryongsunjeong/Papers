import { mkdirSync, existsSync } from 'node:fs';
import {
  chromium,
  executablePath,
  origin,
  output,
  createPage,
  settle,
  writeJSON,
  readJSON,
} from './environment.mjs';
import { routeCases } from './cases.mjs';

const phase = process.argv[2] || 'before';
const dir = `${output}/${phase}`;
mkdirSync(dir, { recursive: true });
const sizes = [
  [1920, 1080],
  [1500, 900],
  [1024, 768],
  [768, 1024],
];
const filter = process.env.PAPERS_VISUAL_CASES?.split(',');
const widths = process.env.PAPERS_VISUAL_WIDTHS?.split(',').map(Number);
const manifest = existsSync(`${dir}/responsive-manifest.json`)
  ? readJSON(`${dir}/responsive-manifest.json`)
  : [];
const failures = [];
const browser = await chromium.launch({ executablePath });
const casesFile = `${output}/responsive-cases.json`;
if (!existsSync(casesFile)) writeJSON(casesFile, routeCases);
const cases = readJSON(casesFile);
const jobs = cases
  .filter((c) => !filter || filter.includes(c.id))
  .flatMap((c) =>
    sizes
      .filter(([w]) => !widths || widths.includes(w))
      .map(([width, height]) => ({ c, width, height })),
  );
async function capture(page, c, state) {
  const { width, height } = page.viewportSize();
  const key = `${c.id}-${width}-${state}`;
  const measurements = await page.evaluate(() => {
    const name = (e) =>
      `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${
        e.classList.length
          ? '.' +
            [...e.classList]
              .filter((c) => !c.includes('['))
              .slice(0, 3)
              .join('.')
          : ''
      }`;
    const rect = (e) => {
      const r = e.getBoundingClientRect();
      return [r.x, r.y, r.width, r.height].map(
        (n) => Math.round(n * 100) / 100,
      );
    };
    const visible = (e) => {
      const r = e.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.height > 0 &&
        getComputedStyle(e).visibility !== 'hidden'
      );
    };
    const elements = [...document.querySelectorAll('body *')].filter(visible);
    return {
      rootOverflow:
        Math.max(
          document.documentElement.scrollWidth,
          document.body.scrollWidth,
        ) - innerWidth,
      overflow: elements
        .filter(
          (e) =>
            e.clientWidth > 0 &&
            e.scrollWidth > e.clientWidth + 2 &&
            !['INPUT', 'TEXTAREA', 'SVG', 'PATH'].includes(e.tagName),
        )
        .map((e) => ({
          element: name(e),
          rect: rect(e),
          excess: e.scrollWidth - e.clientWidth,
          overflowX: getComputedStyle(e).overflowX,
          textOverflow: getComputedStyle(e).textOverflow,
          text: e.textContent?.trim().slice(0, 65),
        })),
      dialogs: elements
        .filter(
          (e) =>
            e.getAttribute('role') === 'dialog' ||
            e.getAttribute('role') === 'listbox',
        )
        .map((e) => ({ element: name(e), rect: rect(e) })),
      controls: elements
        .filter((e) =>
          e.matches(
            'a[href],button,input:not([type=hidden]),textarea,select,[role=tab],[role=combobox],summary,[contenteditable=true]',
          ),
        )
        .map((e) => ({
          element: name(e),
          name: (
            e.getAttribute('aria-label') ||
            e.textContent ||
            e.getAttribute('placeholder') ||
            ''
          )
            .trim()
            .slice(0, 100),
          rect: rect(e),
          disabled: e.matches(':disabled'),
          expanded: e.getAttribute('aria-expanded'),
        })),
    };
  });
  await page.screenshot({
    path: `${dir}/${key}.png`,
    animations: 'disabled',
    caret: 'hide',
  });
  const record = { key, url: c.url, state, width, height, ...measurements };
  writeJSON(`${dir}/${key}.json`, record);
  const index = manifest.findIndex((item) => item.key === key);
  if (index === -1) manifest.push(record);
  else manifest[index] = record;
}
async function worker() {
  while (jobs.length) {
    const { c, width, height } = jobs.shift();
    const { page, context } = await createPage(
      browser,
      width,
      c.role,
      c.department,
      {
        viewport: { width, height },
        hasTouch: width <= 1024,
      },
    );
    const errors = [];
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      await page.goto(origin + c.url, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      if (/\/departments\/[^/]+\/documents$/.test(c.url))
        await page.waitForURL(`${origin}${c.url}/templates`, {
          timeout: 30000,
        });
      await settle(page);
      await capture(page, c, 'initial');
      await page
        .locator('[data-app-main]')
        .evaluateAll((es) => es.forEach((e) => e.scrollTo(0, e.scrollHeight)));
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(150);
      await capture(page, c, 'bottom');
      await page
        .locator('[data-app-main]')
        .evaluateAll((es) => es.forEach((e) => e.scrollTo(0, 0)));
      await page.evaluate(() => scrollTo(0, 0));
      const toggle = page.getByRole('button', {
        name: /사이드바 (펼치기|접기)/,
      });
      if (await toggle.count()) {
        await toggle.click();
        await page.waitForTimeout(400);
        await capture(page, c, 'sidebar-toggle');
      }
      if (errors.length) failures.push({ case: c.id, width, errors });
      console.log('RECORDED', c.id, width, c.url);
    } catch (error) {
      failures.push({ case: c.id, width, error: error.message });
      console.log('FAILED', c.id, width, error.message.split('\n')[0]);
    } finally {
      await context.close();
      writeJSON(`${dir}/responsive-manifest.json`, manifest);
      writeJSON(`${dir}/responsive-failures.json`, failures);
    }
  }
}
try {
  await Promise.all(
    Array.from(
      { length: Number(process.env.PAPERS_VISUAL_WORKERS || 4) },
      worker,
    ),
  );
} finally {
  await browser.close();
}
console.log(JSON.stringify({ captures: manifest.length, failures }));
if (failures.length) process.exitCode = 1;
