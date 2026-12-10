// PLAYWRIGHT_MODULE may point to a local Playwright installation; no production dependency.
import { fileURLToPath } from 'node:url';
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE ?? 'playwright'
);
import { createHash } from 'node:crypto';
import { writeFile, readFile } from 'node:fs/promises';
const root = fileURLToPath(new URL('..', import.meta.url));
const baseUrl = process.env.BASE_URL ?? 'http://localhost:3000';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const page = await browser.newPage({
  viewport: { width: 1800, height: 1100 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
});
page.setDefaultNavigationTimeout(60000);
await page.addInitScript(() =>
  sessionStorage.setItem(
    'pb-ui-preview-identity',
    JSON.stringify({
      role: 'STAFF',
      department: location.pathname.includes('/lab/') ? 'lab' : 'service',
    }),
  ),
);
const selected = process.env.PAPERS_CATALOG_IDS?.split(',');
const manifestPath = `${root}/src/features/catalog/utils/thumbnail-manifest.json`;
const manifest = selected
  ? JSON.parse(await readFile(manifestPath, 'utf8'))
  : {};
const captured = new Set();
try {
  departments: for (const department of ['service', 'lab']) {
    await page.goto(baseUrl + '/login', { waitUntil: 'domcontentloaded' });
    await page.evaluate(
      (d) =>
        sessionStorage.setItem(
          'pb-ui-preview-identity',
          JSON.stringify({ role: 'STAFF', department: d }),
        ),
      department,
    );
    for (const kind of ['templates', 'blocks']) {
      await page.goto(
        `${baseUrl}/departments/${department}/documents/${kind}`,
        { waitUntil: 'domcontentloaded' },
      );
      await page
        .locator('[data-library-id]')
        .first()
        .waitFor({ timeout: 60000 });
      while (await page.getByRole('button', { name: /더 보기/ }).count()) {
        await page.getByRole('button', { name: /더 보기/ }).click();
      }
      const ids = await page
        .locator('[data-library-id]')
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.libraryId));
      for (const id of ids) {
        if (captured.has(id) || (selected && !selected.includes(id))) continue;
        captured.add(id);

        await page.locator(`[data-library-id=${JSON.stringify(id)}]`).click();
        const paper = page.locator('.libraryPaper');
        await paper.locator('.bn-editor').waitFor({ timeout: 60000 });
        await page.waitForTimeout(250);
        const original = await paper.getAttribute('style');
        await paper.evaluate((el) => {
          Object.assign(el.style, {
            zoom: '1',
            position: 'fixed',
            left: '20px',
            top: '20px',
            width: '640px',
            height: '420px',
            overflow: 'hidden',
            zIndex: '99999',
            background: 'white',
          });
        });

        const hide = await page.addStyleTag({
          content:
            'body * { visibility: hidden !important; } .libraryPaper, .libraryPaper * { visibility: visible !important; }',
        });
        const buffer = await paper.screenshot({
          animations: 'disabled',
          timeout: 20000,
        });
        const file =
          createHash('sha256').update(buffer).digest('hex').slice(0, 16) +
          '.png';
        await writeFile(`${root}/public/images/catalog/${file}`, buffer);
        await hide.evaluate((el) => el.remove());
        await paper.evaluate(
          (el, s) => el.setAttribute('style', s ?? ''),
          original,
        );
        manifest[id] = `/images/catalog/${file}`;
        console.log(id, file);
        if (selected?.every((key) => captured.has(key))) break departments;
      }
    }
  }
  await writeFile(
    `${root}/src/features/catalog/utils/thumbnail-manifest.json`,
    JSON.stringify(manifest, null, 2) + '\n',
  );
} finally {
  await browser.close();
}
