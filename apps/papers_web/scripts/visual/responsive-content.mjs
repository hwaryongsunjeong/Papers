import assert from 'node:assert/strict';
import {
  chromium,
  executablePath,
  origin,
  createPage,
  settle,
} from './environment.mjs';
import { recorder } from './recorder.mjs';

const { capture, failures, save } = recorder('responsive-content');
const browser = await chromium.launch({ executablePath });

try {
  for (const [width, height] of [
    [1920, 1080],
    [1500, 900],
    [1024, 768],
    [768, 1024],
  ]) {
    const { page, context } = await createPage(
      browser,
      width,
      'STAFF',
      'service',
      {
        viewport: { width, height },
      },
    );
    try {
      for (const [name, path, sidebar] of [
        [
          'read',
          '/documents/v8-service-2',
          'aside[aria-label="문서 정보와 코멘트"]',
        ],
        ['write', '/spaces/demo/docs/demo/edit', '.writeSidebar'],
      ]) {
        await page.goto(origin + path, {
          waitUntil: 'domcontentloaded',
          timeout: 60000,
        });
        // Restore the default sidebar choice before testing both states.
        const compact = width <= 1440;
        const shell = page.locator('[data-app-shell]');
        await shell.waitFor();
        await page.waitForTimeout(600);
        if ((await shell.getAttribute('data-compact')) !== String(compact)) {
          await page
            .getByRole('button', {
              name: compact ? '사이드바 접기' : '사이드바 펼치기',
              exact: true,
            })
            .click();
        }
        await settle(page);
        await page.locator('[data-app-main] article').waitFor();
        for (const state of ['default', 'toggled']) {
          if (state === 'toggled') {
            await page
              .getByRole('button', {
                name: compact ? '사이드바 펼치기' : '사이드바 접기',
                exact: true,
              })
              .click();
            await page.waitForTimeout(500);
          }
          const geometry = await page.evaluate((selector) => {
            const article = document.querySelector('[data-app-main] article');
            const paper = article.getBoundingClientRect();
            const stage = article.parentElement.getBoundingClientRect();
            const panel = document
              .querySelector(selector)
              .getBoundingClientRect();
            const main = document
              .querySelector('[data-app-main]')
              .getBoundingClientRect();
            const back = document
              .querySelector('.writeBack')
              ?.getBoundingClientRect();
            return {
              contained:
                paper.left >= stage.left && paper.right <= stage.right + 1,
              separated:
                panel.left >= stage.right - 1 ||
                panel.top >= Math.max(stage.bottom, paper.bottom) - 1,
              backVisible:
                !back || (back.left >= main.left && back.right <= main.right),
              overflow: document.documentElement.scrollWidth > innerWidth,
            };
          }, sidebar);
          assert(geometry.contained, 'Document paper must fit its stage');
          assert(
            geometry.separated,
            'Sidebar/comments must not overlap the document',
          );
          assert(
            geometry.backVisible,
            'The back control must remain inside the content area',
          );
          assert.equal(geometry.overflow, false);
          await capture(page, `${width}-${name}-${state}`);
        }
      }

      await page.goto(origin + '/departments/service/documents/blocks', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      const cards = page.locator('[data-library-id]');
      await cards.first().waitFor();
      const more = page.getByRole('button', { name: /^더 보기/ });
      for (let i = 0; i < 5 && (await more.count()); i++) {
        await more.click();
        await page.waitForTimeout(200);
      }
      assert.equal(
        await cards.count(),
        26,
        'Every built-in block must remain reachable',
      );
      for (let i = 0; i < 26; i++) {
        await cards.nth(i).click();
        const preview = page.getByRole('complementary', { name: / 미리보기$/ });
        await preview.waitFor();
        assert.equal(
          await preview.evaluate((e) => e.scrollWidth > e.clientWidth + 1),
          false,
        );
        await capture(page, `${width}-block-${i}`);
      }
      console.log(
        'PASS document containment and 26 block previews',
        width,
        height,
      );
    } catch (error) {
      failures.push({ width, height, error: error.stack });
      await capture(page, `${width}-failure`).catch(() => {});
    } finally {
      await context.close();
      save();
    }
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify({ failures }));
if (failures.length) process.exitCode = 1;
