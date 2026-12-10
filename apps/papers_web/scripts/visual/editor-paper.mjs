import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import {
  chromium,
  executablePath,
  origin,
  output,
  createPage,
  settle,
  writeJSON,
} from './environment.mjs';

const phase = process.argv[2] || 'after';
const dir = `${output}/editor-paper/${phase}`;
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath });
const results = [];
try {
  for (const width of (process.env.PAPERS_VISUAL_WIDTHS || '1920,1500,1024,768')
    .split(',')
    .map(Number)) {
    const height = { 1920: 1080, 1500: 900, 1024: 768, 768: 1024 }[width];
    const { page, context } = await createPage(
      browser,
      width,
      'STAFF',
      'service',
      {
        viewport: { width, height },
        hasTouch: width <= 1024,
      },
    );
    page.setDefaultTimeout(20000);
    const record = { width, height, states: [], failures: [] };
    const check = (name, fn) => {
      try {
        fn();
      } catch (error) {
        record.failures.push(`${name}: ${error.message}`);
      }
    };
    const measure = async (name) => {
      const metrics = await page.locator('.documentStage').evaluate((stage) => {
        const paper = stage.querySelector('article.paper');
        const editor = paper.querySelector('.bn-editor');
        const toolbar = stage.querySelector('#document-toolbar');
        const main = stage.closest('main');
        const box = (el) => {
          const r = el.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, height: r.height };
        };
        return {
          paper: box(paper),
          editor: box(editor),
          toolbar: box(toolbar),
          stage: box(stage),
          main: box(main),
          paperClient: paper.clientHeight,
          paperScroll: paper.scrollHeight,
          toolbarBackground: getComputedStyle(toolbar).backgroundColor,
          stageBackground: getComputedStyle(stage).backgroundColor,
          rootOverflow: document.documentElement.scrollWidth - innerWidth,
          stageOverflow: stage.scrollWidth - stage.clientWidth,
          blockCount: editor.querySelectorAll(
            '[data-node-type="blockContainer"]',
          ).length,
        };
      });
      record.states.push({ name, ...metrics });
      await page.screenshot({ path: `${dir}/${width}-${name}.png` });
      check(`${name} paper contains content`, () => {
        assert.ok(
          metrics.paper.bottom >= metrics.editor.bottom,
          JSON.stringify(metrics),
        );
        assert.ok(metrics.paperScroll <= metrics.paperClient + 1);
      });
      check(`${name} matching canvas`, () =>
        assert.equal(metrics.toolbarBackground, metrics.stageBackground),
      );
      check(`${name} horizontal overflow`, () => {
        assert.equal(metrics.rootOverflow, 0);
        assert.ok(metrics.stageOverflow <= 1);
      });
      return metrics;
    };
    const replaceBody = async (html) => {
      const editor = page.locator('.bn-editor[contenteditable="true"]');
      await editor.locator('.bn-inline-content').first().click();
      // BlockNote first selects the current block, then the entire document.
      await page.keyboard.press('ControlOrMeta+A');
      await page.keyboard.press('ControlOrMeta+A');
      await editor.evaluate((el, value) => {
        const data = new DataTransfer();
        data.setData('text/html', value);
        data.setData('text/plain', value.replace(/<[^>]*>/g, '\n'));
        el.dispatchEvent(
          new ClipboardEvent('paste', {
            clipboardData: data,
            bubbles: true,
            cancelable: true,
          }),
        );
      }, html);
      await page.waitForTimeout(400);
      assert.equal(
        await editor.locator('[data-node-type="blockContainer"]').count(),
        (html.match(/<p>/g) || []).length,
        'Pasted body must replace the whole document',
      );
    };
    const top = async () => {
      await page.evaluate(() => {
        document.querySelector('main').scrollTop = 0;
        document.querySelector('.documentStage').scrollTop = 0;
      });
      await page.waitForTimeout(150);
    };
    try {
      await page.goto(origin + '/documents/v8-service-1', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await settle(page);
      await page.getByRole('button', { name: '수정', exact: true }).click();
      await page.locator('.bn-editor[contenteditable="true"]').waitFor();
      await settle(page);
      await measure('existing');
      await replaceBody('<p>짧은 문서 높이 확인</p>');
      await top();
      const short = await measure('short');
      check('short document fills available viewport', () =>
        assert.ok(short.paper.bottom >= short.main.bottom - 40),
      );
      const longHTML = Array.from(
        { length: 80 },
        (_, i) =>
          `<p>문단 ${i + 1}. 내용이 길어지면 문서의 흰 배경과 하단 여백도 함께 늘어나야 합니다.</p>`,
      ).join('');
      await replaceBody(longHTML);
      await top();
      const long = await measure('long-top');
      check('long document grows', () => {
        assert.ok(long.blockCount >= 80);
        assert.ok(long.paper.height > short.paper.height + 500);
      });
      await page
        .getByText('문단 80.', { exact: false })
        .scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      const bottom = await measure('long-bottom');
      check('last paragraph remains on paper', () =>
        assert.ok(bottom.paper.bottom >= bottom.editor.bottom + 20),
      );
      if (width >= 1500) {
        check('toolbar stays visible', () => {
          assert.ok(bottom.toolbar.top >= bottom.stage.top - 1);
          assert.ok(bottom.toolbar.bottom < height);
        });
      }
      await page.getByRole('button', { name: '저장', exact: true }).click();
      await page
        .getByText('저장하지 않은 변경사항', { exact: true })
        .waitFor({ state: 'hidden' });
      await page
        .getByRole('button', { name: '편집 마치기', exact: true })
        .click();
      await page.getByRole('button', { name: '수정', exact: true }).click();
      await page.locator('.bn-editor[contenteditable="true"]').waitFor();
      await top();
      await measure('saved-long');
      await replaceBody('<p>짧게 줄인 문서</p>');
      await top();
      const shrunk = await measure('short-again');
      check('paper shrinks back to viewport minimum', () =>
        assert.ok(Math.abs(shrunk.paper.height - short.paper.height) < 2),
      );
    } catch (error) {
      record.failures.push(error.stack);
    } finally {
      results.push(record);
      writeJSON(`${dir}/results.json`, results);
      console.log(width, record.failures.length ? record.failures : 'PASS');
      await context.close();
    }
  }
} finally {
  await browser.close();
}
if (results.some((r) => r.failures.length)) process.exitCode = 1;
