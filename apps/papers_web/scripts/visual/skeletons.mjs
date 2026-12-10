import assert from 'node:assert/strict';
import {
  mkdirSync,
  writeFileSync,
  existsSync,
  unlinkSync,
  rmdirSync,
} from 'node:fs';
import {
  chromium,
  executablePath,
  origin,
  output,
  createPage,
  writeJSON,
  readJSON,
} from './environment.mjs';
const route = 'src/app/(workspace)/visual-skeleton-check';
const file = `${route}/page.tsx`;
assert.ok(!existsSync(file), 'Do not replace an existing route');
mkdirSync(route, { recursive: true });
writeFileSync(
  file,
  `'use client';\nimport { useSearchParams } from 'next/navigation';\nimport { PageSkeleton, type SkeletonVariant } from '@/components/common/PageSkeleton';\nexport default function Fixture() { const query=useSearchParams(); return process.env.NODE_ENV === 'development' ? <PageSkeleton variant={query.get('variant') as SkeletonVariant} /> : null; }\n`,
);
const dir = `${output}/skeletons`;
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath });
const results = existsSync(`${dir}/results.json`)
  ? readJSON(`${dir}/results.json`)
  : [];
try {
  for (const width of (process.env.PAPERS_VISUAL_WIDTHS || '1920,1500,1024,768')
    .split(',')
    .map(Number)) {
    const { page, context } = await createPage(
      browser,
      width,
      'STAFF',
      'service',
      {
        viewport: {
          width,
          height:
            width === 1500
              ? 900
              : width === 1024
                ? 768
                : width === 768
                  ? 1024
                  : 1080,
        },
      },
    );
    for (const variant of [
      'home',
      'executive',
      'board',
      'calendar',
      'lab',
      'library',
      'blocks',
      'document',
      'editor',
      'reports',
      'profile',
      'settings',
      'employees',
      'notifications',
      'work-note',
      'search',
      'chat',
      'status',
      'article',
      'form',
      'auth',
    ].filter(
      (v) =>
        !process.env.PAPERS_SKELETON_VARIANTS ||
        process.env.PAPERS_SKELETON_VARIANTS.split(',').includes(v),
    )) {
      const previous = results.findIndex(
        (r) => r.width === width && r.variant === variant,
      );
      if (previous >= 0) results.splice(previous, 1);
      try {
        // next dev registers newly created fixture routes asynchronously.
        // Retry only that initial 404; a rendered fixture must pass every check.
        for (let attempt = 0; attempt < 20; attempt++) {
          const response = await page.goto(
            `${origin}/visual-skeleton-check?preview=1&variant=${variant}`,
            { waitUntil: 'domcontentloaded', timeout: 60000 },
          );
          if (response?.status() !== 404) break;
          await page.waitForTimeout(1000);
        }
        await page
          .locator(`[data-page-skeleton="${variant}"]`)
          .waitFor({ timeout: 30000 });
        await page.waitForFunction(
          () =>
            document
              .querySelector('[data-app-shell]')
              ?.getAttribute('data-compact') ===
            String(matchMedia('(max-width: 1440px)').matches),
          undefined,
          { timeout: 30000 },
        );
        await page.waitForTimeout(500);
        await page.evaluate(() => document.fonts.ready);
        await page.addStyleTag({
          content: 'nextjs-portal{display:none!important}',
        });
        await page.screenshot({
          path: `${dir}/${width}-${variant}.png`,
          animations: 'disabled',
        });
        const metrics = await page
          .locator('[data-app-main]')
          .evaluate((el) => ({
            mainWidth: el.clientWidth,
            scrollWidth: el.scrollWidth,
            height: el.clientHeight,
            scrollHeight: el.scrollHeight,
          }));
        assert.ok(
          metrics.scrollWidth <= metrics.mainWidth + 1,
          `${variant}: horizontal overflow ${metrics.scrollWidth} > ${metrics.mainWidth}`,
        );
        results.push({ width, variant, ...metrics });
      } catch (error) {
        const rendered = await page
          .locator('[data-page-skeleton]')
          .evaluateAll((els) =>
            els.map((el) => ({
              kind: el.getAttribute('data-page-skeleton'),
              rect: el.getBoundingClientRect().toJSON(),
            })),
          );
        results.push({
          width,
          variant,
          error: error.message,
          url: page.url(),
          rendered,
        });
        await page
          .screenshot({ path: `${dir}/${width}-${variant}-failure.png` })
          .catch(() => {});
        console.error(width, variant, error.message);
      }
      writeJSON(`${dir}/results.json`, results);
    }
    await context.close();
    console.log('SKELETON', width);
  }
} finally {
  await browser.close();
  unlinkSync(file);
  rmdirSync(route);
}
if (results.some((r) => r.error)) process.exitCode = 1;
