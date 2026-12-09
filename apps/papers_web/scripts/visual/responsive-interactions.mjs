import assert from 'node:assert/strict';
import {
  chromium,
  executablePath,
  origin,
  createPage,
  settle,
} from './environment.mjs';
import { recorder } from './recorder.mjs';

const { capture, failures, save } = recorder('responsive-interactions');
const browser = await chromium.launch({ executablePath });

async function withinViewport(locator, page) {
  const rect = await locator.boundingBox();
  const size = page.viewportSize();
  assert(rect, 'The control must be rendered');
  assert(rect.x >= 0 && rect.y >= 0, 'The control must start on screen');
  assert(rect.x + rect.width <= size.width + 1, 'No horizontal clipping');
  assert(rect.y + rect.height <= size.height + 1, 'No vertical clipping');
}

try {
  for (const [width, height] of [
    [768, 1024],
    [1024, 768],
  ]) {
    const { page, context } = await createPage(browser, width, 'STAFF', 'lab', {
      viewport: { width, height },
      hasTouch: true,
    });
    const button = (name) => page.getByRole('button', { name, exact: true });
    try {
      await page.goto(origin, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await settle(page);
      // A touch emits pointerenter before click. Hover must not toggle the
      // controlled Radix popover before its click handler processes the tap.
      await button('문서').tap();
      const flyout = page.getByRole('navigation', { name: '문서 하위 메뉴' });
      await flyout.waitFor({ state: 'visible' });
      await page.waitForTimeout(400);
      assert(await flyout.isVisible(), 'The touch menu must remain open');
      await withinViewport(flyout, page);
      await capture(page, `${width}-touch-document-menu`);
      await flyout.getByRole('link', { name: '템플릿', exact: true }).tap();
      await page.waitForURL('**/templates');
      await settle(page);
      await button('사이드바 펼치기').tap();
      await page.waitForTimeout(400);
      await button('새 템플릿').tap();
      const dialog = page.getByRole('dialog');
      await withinViewport(dialog, page);
      const name = dialog.getByRole('textbox', { name: '양식 이름 *' });
      await name.fill('태블릿 회전 검증');
      await name.scrollIntoViewIfNeeded();
      await withinViewport(name, page);
      await capture(page, `${width}-expanded-template-form`);
      await page.setViewportSize({ width: height, height: width });
      await page.waitForTimeout(600);
      await withinViewport(dialog, page);
      assert.equal(await name.inputValue(), '태블릿 회전 검증');
      const cancel = dialog.getByRole('button', { name: '취소', exact: true });
      await cancel.scrollIntoViewIfNeeded();
      await withinViewport(cancel, page);
      await capture(page, `${width}-rotated-template-form`);
      await cancel.tap();
      assert.equal(await dialog.count(), 0);
      await page.setViewportSize({ width, height });

      await page.goto(origin + '/ai-lab', {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      // The explicit sidebar choice persists; settle assumes the default.
      await page.locator('[data-lab-setup]').waitFor();
      await page.getByLabel('평가 CSV 첨부').setInputFiles({
        name: 'responsive-questions.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('question,answer\n1+1,2\n'),
      });
      await button('비교하기').tap();
      await page
        .getByText('비교가 완료됐어요', { exact: true })
        .waitFor({ timeout: 30000 });
      const cards = page.locator('[data-model-card]');
      for (let i = 0; i < 3; i++) {
        const card = cards.nth(i);
        const rect = await card.boundingBox();
        assert(
          rect.width >= 300,
          'Each model needs readable chart/metric space',
        );
        assert.equal(
          await card.evaluate((e) => e.scrollWidth > e.clientWidth + 1),
          false,
        );
        await card.scrollIntoViewIfNeeded();
        await capture(page, `${width}-expanded-model-${i}`);
      }
      await button('자세히 보기').first().tap();
      await withinViewport(dialog, page);
      const report = dialog.getByRole('button', { name: '보고서 작성하기' });
      await withinViewport(report, page);
      await capture(page, `${width}-expanded-model-dashboard`);
      await report.tap();
      await page.waitForURL('**/documents/**');
      await page.locator('[data-lab-report]').waitFor();
      assert.equal(
        await page.getByText('코멘트 0', { exact: true }).count(),
        0,
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await capture(page, `${width}-expanded-report`);
      console.log('PASS touch and rotation', width, height);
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
