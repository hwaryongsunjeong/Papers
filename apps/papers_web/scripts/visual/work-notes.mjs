import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import {
  chromium,
  executablePath,
  createPage,
  settle,
  origin,
  output,
  writeJSON,
} from './environment.mjs';

const phase = process.argv[2] || 'after';
const directory = `${output}/${phase}/work-notes`;
mkdirSync(directory, { recursive: true });
const sizes = [
  [1920, 1080],
  [1500, 900],
  [1024, 768],
  [768, 1024],
];
const identities = [
  {
    id: 'service',
    role: 'STAFF',
    department: 'service',
    feature: 'weekly-report',
  },
  { id: 'lead', role: 'LEAD', department: 'service', feature: 'weekly-report' },
  { id: 'lab', role: 'STAFF', department: 'lab', feature: 'model-comparison' },
  { id: 'ceo', role: 'ADMIN', department: null, feature: 'reading-reports' },
];
const noteFilter = process.env.PAPERS_VISUAL_NOTES?.split(',');
const slugs = [
  'weekly-report',
  'review-ready',
  'model-comparison',
  'reading-reports',
].filter((slug) => !noteFilter || noteFilter.includes(slug));
const widths = process.env.PAPERS_VISUAL_WIDTHS?.split(',').map(Number);
const roles = process.env.PAPERS_VISUAL_IDENTITIES?.split(',');
const jobs = identities
  .filter((i) => !roles || roles.includes(i.id))
  .flatMap((identity) =>
    sizes
      .filter(([w]) => !widths || widths.includes(w))
      .map(([width, height]) => ({ identity, width, height })),
  );
const results = [];
const captures = [];
const failures = [];
const browser = await chromium.launch({ executablePath });

async function record(page, key, locator) {
  if (locator) await locator.scrollIntoViewIfNeeded();
  await page.waitForTimeout(100);
  const geometry = await page.evaluate(() => {
    const root = document.querySelector('[data-app-main]');
    const clipped = [
      ...document.querySelectorAll(
        '[data-home-work-notes] a, [data-work-note] a, [data-work-note] button',
      ),
    ]
      .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2)
      .map((el) => el.textContent?.trim());
    return {
      pageOverflow: document.documentElement.scrollWidth - innerWidth,
      contentOverflow: root ? root.scrollWidth - root.clientWidth : 0,
      clipped,
    };
  });
  assert.ok(geometry.pageOverflow <= 1, `${key}: page overflow`);
  assert.ok(geometry.contentOverflow <= 1, `${key}: content overflow`);
  assert.deepEqual(geometry.clipped, [], `${key}: clipped controls`);
  await page.screenshot({
    path: `${directory}/${key}.png`,
    animations: 'disabled',
  });
  captures.push({ key, ...geometry });
}

async function worker() {
  while (jobs.length) {
    const { identity, width, height } = jobs.shift();
    const key = `${identity.id}-${width}`;
    const { context, page } = await createPage(
      browser,
      width,
      identity.role,
      identity.department,
      { viewport: { width, height }, hasTouch: width <= 1024 },
    );
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    try {
      await page.goto(origin, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await settle(page);
      const section = page.locator('[data-home-work-notes]');
      await section.waitFor();
      const feature = section.locator('a').first();
      assert.equal(
        await feature.getAttribute('href'),
        `/work-notes/${identity.feature}`,
      );
      assert.equal(await section.locator('a').count(), 3);
      await record(page, `${key}-home`, section);
      await feature.hover();
      await record(page, `${key}-home-hover`);
      await feature.focus();
      await record(page, `${key}-home-focus`);
      await feature.press('Enter');
      await page.locator(`[data-work-note="${identity.feature}"]`).waitFor();
      await settle(page);
      assert.equal(
        new URL(page.url()).pathname,
        `/work-notes/${identity.feature}`,
      );
      for (const slug of slugs) {
        await page.goto(`${origin}/work-notes/${slug}`, {
          waitUntil: 'domcontentloaded',
          timeout: 60000,
        });
        await settle(page);
        const note = page.locator(`[data-work-note="${slug}"]`);
        await note.waitFor();
        assert.equal(await note.locator('h1').count(), 1);
        assert.equal(await note.locator('tbody tr').count(), 3);
        await record(page, `${key}-${slug}-top`);
        await record(
          page,
          `${key}-${slug}-example`,
          page.locator('#note-example'),
        );
        await record(
          page,
          `${key}-${slug}-checklist`,
          page.locator('#note-checklist'),
        );
        const checks = page.getByRole('checkbox');
        assert.equal(await checks.count(), 4);
        await checks.first().focus();
        await checks.first().press('Space');
        assert.equal(await checks.first().getAttribute('aria-checked'), 'true');
        for (let i = 1; i < 4; i++) await checks.nth(i).click();
        assert.match(
          await page.locator('#note-checklist').innerText(),
          /4 \/ 4 확인/,
        );
        await record(
          page,
          `${key}-${slug}-checked`,
          page.locator('#note-checklist'),
        );
        await page.getByRole('button', { name: '다시 점검하기' }).click();
        assert.equal(
          await checks.first().getAttribute('aria-checked'),
          'false',
        );
        assert.match(
          await page.locator('#note-checklist').innerText(),
          /0 \/ 4 확인/,
        );
        await page
          .getByRole('navigation', { name: '이 노트의 목차' })
          .getByRole('link', { name: '작성 예시 살펴보기', exact: false })
          .click();
        await page.waitForURL((url) => url.hash === '#note-example');
        assert.equal(new URL(page.url()).hash, '#note-example');
        const exampleY = await page
          .locator('#note-example')
          .evaluate((el) => el.getBoundingClientRect().top);
        assert.ok(exampleY >= 0 && exampleY < height, 'TOC target visible');
        const actions = await page
          .locator('[data-note-actions] a')
          .evaluateAll((els) =>
            els.map((el) => ({
              href: el.getAttribute('href'),
              name: el.textContent,
            })),
          );
        assert.ok(actions.length > 0);
        if (identity.role === 'ADMIN')
          assert.ok(
            actions.every((a) => /^\/(documents\/[^/]+|reports)$/.test(a.href)),
            'ADMIN read-only destinations',
          );
        const toggle = page.getByRole('button', {
          name: /사이드바 (펼치기|접기)/,
        });
        await toggle.click();
        await page.waitForTimeout(200);
        await record(
          page,
          `${key}-${slug}-sidebar`,
          page.locator('#note-example'),
        );
        const exampleTable = page.getByRole('region', {
          name: '업무 노트 작성 예시 표',
        });
        if (
          await exampleTable.evaluate((el) => el.scrollWidth > el.clientWidth)
        ) {
          await exampleTable.focus();
          await exampleTable.press('ArrowRight');
          await page.waitForTimeout(200);
          assert.ok(
            await exampleTable.evaluate((el) => el.scrollLeft > 0),
            'table supports keyboard horizontal scrolling',
          );
          await record(page, `${key}-${slug}-table-scroll`);
        }
        await toggle.click();
        for (const action of actions) {
          await page
            .locator(`[data-note-actions] a[href="${action.href}"]`)
            .click();
          await page.waitForURL(
            (url) => url.pathname === new URL(action.href, origin).pathname,
            { timeout: 30000 },
          );
          await settle(page);
          assert.ok(
            !/404|이 부서의 양식을 사용할 권한이 없어요/.test(
              await page.locator('[data-app-main]').innerText(),
            ),
            'valid action destination',
          );
          if (action.href.includes('?template=')) {
            await page
              .getByRole('link', { name: '템플릿 사용', exact: true })
              .waitFor();
            assert.equal(
              new URL(page.url()).search,
              new URL(action.href, origin).search,
            );
          }
          await record(
            page,
            `${key}-${slug}-action-${actions.indexOf(action)}`,
          );
          await page.goBack({ waitUntil: 'domcontentloaded' });
          await page.waitForURL(
            (url) => url.pathname === `/work-notes/${slug}`,
            { timeout: 30000 },
          );
          await note.waitFor({ timeout: 30000 });
          await settle(page);
        }
        // Related notes and return-home are real navigation, without retaining a previous checklist.
        const related = note.locator('a[href^="/work-notes/"]').first();
        const relatedHref = await related.getAttribute('href');
        await related.click();
        await page.waitForURL((url) => url.pathname === relatedHref);
        await settle(page);
        assert.match(
          await page.locator('#note-checklist').innerText(),
          /0 \/ 4 확인/,
        );
      }
      await page.getByRole('link', { name: '홈으로', exact: true }).click();
      await section.waitFor();
      assert.deepEqual(errors, [], 'browser runtime errors');
      results.push({
        identity: identity.id,
        width,
        height,
        notes: slugs.length,
        status: 'passed',
      });
      console.log('PASS', key);
    } catch (error) {
      failures.push({ key, error: error.stack, errors });
      console.log('FAIL', key, error.message);
      await page
        .screenshot({ path: `${directory}/${key}-failure.png` })
        .catch(() => {});
    } finally {
      await context.close();
      writeJSON(`${directory}/results.json`, { results, failures, captures });
    }
  }
}
try {
  await Promise.all(
    Array.from(
      { length: Number(process.env.PAPERS_VISUAL_WORKERS || 3) },
      worker,
    ),
  );
} finally {
  await browser.close();
}
console.log(
  JSON.stringify({
    passed: results.length,
    captures: captures.length,
    failures: failures.length,
  }),
);
if (failures.length) process.exitCode = 1;
