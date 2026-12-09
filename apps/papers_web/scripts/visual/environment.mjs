import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
const require = createRequire(import.meta.url);
const pwPath = process.env.PAPERS_PLAYWRIGHT || 'playwright-core';
export const { chromium } = require(pwPath);
const pwRoot = dirname(require.resolve(pwPath));
export const { PNG } = require(resolve(pwRoot, 'lib/utilsBundle.js'));
export const pixelmatch = require(
  resolve(pwRoot, 'lib/third_party/pixelmatch.js'),
);
export const executablePath = process.env.PAPERS_CHROMIUM;
export const origin = process.env.PAPERS_VISUAL_URL || 'http://localhost:3000';
export const output =
  process.env.PAPERS_VISUAL_OUT || join(tmpdir(), 'papers-visual-review');
export const writeJSON = (path, data) => {
  mkdirSync(resolve(path, '..'), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2));
};
export const readJSON = (path) => JSON.parse(readFileSync(path, 'utf8'));
export async function createPage(
  browser,
  width,
  role = 'STAFF',
  department = 'service',
) {
  const context = await browser.newContext({
    viewport: {
      width,
      height: width === 390 ? 844 : width === 1366 ? 768 : 1080,
    },
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    deviceScaleFactor: 1,
  });
  await context.addInitScript(
    ({ role, department }) => {
      sessionStorage.setItem(
        'pb-ui-preview-identity',
        JSON.stringify({ role, department }),
      );
      let seed = 42;
      Math.random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      let n = 0;
      crypto.randomUUID = () =>
        `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
    },
    { role, department },
  );
  // Never deliver invitations, mail, uploads or account changes to a real API.
  await context.route(/https?:\/\/[^/]+:(4010|4020)\//, async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const body = pathname.endsWith('/auth/me')
      ? { user: null, csrfToken: 'visual-fixture', companies: [], spaces: [] }
      : { message: '화면 기록용 연결 상태', code: 'UNAVAILABLE' };
    await route.fulfill({
      status: pathname.endsWith('/auth/me') ? 200 : 503,
      contentType: 'application/json',
      headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-credentials': 'true',
      },
      body: JSON.stringify(body),
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  await page.clock.setFixedTime(new Date('2026-12-09T03:00:00Z'));
  return { context, page };
}
export async function settle(page) {
  await page.waitForLoadState('domcontentloaded');
  await page.evaluate(() =>
    Promise.race([
      document.fonts.ready,
      new Promise((r) => setTimeout(r, 5000)),
    ]),
  );
  await page.addStyleTag({
    content:
      'nextjs-portal{display:none!important} *{caret-color:transparent!important}',
  });
  await page.waitForTimeout(450);
  await page.evaluate(() =>
    Promise.race([
      Promise.all(
        [...document.images]
          .filter((i) => {
            const r = i.getBoundingClientRect();
            return (
              r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0
            );
          })
          .map((i) => i.decode().catch(() => {})),
      ),
      new Promise((r) => setTimeout(r, 1500)),
    ]),
  );
}
