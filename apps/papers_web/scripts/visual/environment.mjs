import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
const fontRequests = new Map();
export async function createPage(
  browser,
  width,
  role = 'STAFF',
  department = 'service',
  options = {},
) {
  const { fixedTime = true, ...contextOptions } = options;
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
    ...contextOptions,
  });
  // Replay the same font responses across baseline and verification runs.
  await context.route(
    /https:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net\/gh\/orioncactus\/pretendard)/,
    async (route) => {
      const url = route.request().url();
      if (!fontRequests.has(url)) {
        fontRequests.set(
          url,
          (async () => {
            const key = createHash('sha256').update(url).digest('hex');
            const file = `${output}/fonts/${key}.json`;
            if (existsSync(file)) return readJSON(file);
            const response = await route.fetch({ timeout: 60000 });
            if (!response.ok())
              throw new Error(`Font response ${response.status()}: ${url}`);
            const data = {
              url,
              contentType: response.headers()['content-type'],
              body: (await response.body()).toString('base64'),
            };
            writeJSON(file, data);
            return data;
          })(),
        );
      }
      const data = await fontRequests.get(url);
      await route.fulfill({
        status: 200,
        contentType: data.contentType,
        body: Buffer.from(data.body, 'base64'),
      });
    },
  );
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
  if (fixedTime)
    await page.clock.setFixedTime(new Date('2026-12-09T03:00:00Z'));
  return { context, page };
}
export async function settle(page) {
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(700);
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('[data-app-shell]')].every(
        (e) =>
          e.getAttribute('data-compact') ===
          String(matchMedia('(max-width: 1440px)').matches),
      ),
    undefined,
    { timeout: 20000 },
  );
  // Desktop SSR already matches the wide shell. Wait for its React handlers,
  // otherwise a fast capture/click can precede hydration and use the STAFF fallback.
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('[data-app-shell]')].every((shell) => {
        const button = shell.querySelector('button[aria-label^="사이드바"]');
        return (
          button &&
          Object.keys(button).some(
            (key) =>
              key.startsWith('__reactProps$') &&
              typeof button[key]?.onClick === 'function',
          )
        );
      }),
    undefined,
    { timeout: 30000 },
  );
  await page.waitForTimeout(250);
  const url = new URL(page.url());
  if (
    url.pathname === '/login' ||
    (url.pathname === '/reset-password' && url.searchParams.get('token'))
  ) {
    await page
      .locator('input[type="password"]:not(:disabled)')
      .first()
      .waitFor({ state: 'visible', timeout: 30000 });
  }
  // This preview completes after 2.1s. Capture one stable state instead of
  // racing its progress steps between the initial/bottom/sidebar screenshots.
  if (
    url.pathname.endsWith('/omok') &&
    url.searchParams.get('state') === 'loading'
  ) {
    await page
      .locator('textarea[aria-label="오목이에게 메시지"]:not(:disabled)')
      .waitFor({ state: 'visible', timeout: 30000 });
  }
  await page.evaluate(async () => {
    await Promise.all(
      [400, 500, 600, 700, 800].flatMap((weight) => [
        document.fonts.load(`${weight} 14px "Plus Jakarta Sans"`, '1234567890'),
        document.fonts.load(`${weight} 14px Pretendard`, '화면 기록'),
      ]),
    );
    await document.fonts.ready;
  });
  await page.waitForFunction(
    () =>
      !document.querySelector(
        '[aria-label="콘텐츠 로딩"][aria-busy="true"], [aria-label="문서 본문 로딩"][aria-busy="true"]',
      ),
    undefined,
    { timeout: 30000 },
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
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error('Visible images did not finish decoding')),
          15000,
        ),
      ),
    ]),
  );
}
