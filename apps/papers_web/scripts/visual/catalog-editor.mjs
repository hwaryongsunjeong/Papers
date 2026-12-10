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
const dir = `${output}/catalog-editor`;
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath });
const results = [];
try {
  for (const width of (process.env.PAPERS_VISUAL_WIDTHS || '1920,1500,1024,768')
    .split(',')
    .map(Number)) {
    const { page: p, context } = await createPage(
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
    p.setDefaultTimeout(20000);
    const go = async (url) => {
      await p.goto(origin + url, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await settle(p);
    };
    const shot = async (name) =>
      p.screenshot({
        path: `${dir}/${width}-${name}.png`,
        animations: 'disabled',
      });
    try {
      await go('/departments/service/documents/blocks');
      const more = p.getByRole('button', { name: /더 보기/ });
      while (await more.count()) {
        await more.evaluate((el) => el.click());
        await p.waitForTimeout(300);
      }
      const names = await p
        .locator('[data-library-id]')
        .evaluateAll((els) => els.map((el) => el.dataset.libraryId));
      assert.equal(names.length, 23);
      assert.ok(!names.some((n) => /차트/.test(n)));
      await shot('blocks');
      await go('/departments/service/documents/templates');
      for (const id of [
        'education-weekly',
        'education-monthly',
        'education-course-report',
        'education-learner-support',
      ]) {
        const card = p.locator(`[data-library-id="${id}"]`);
        if (!(await card.count())) {
          await p
            .getByRole('button', { name: /더 보기/ })
            .evaluate((el) => el.click());
        }
        await card.click();
        await p.locator('.libraryPaper .bn-editor').waitFor();
        assert.equal(
          await p.locator('.libraryPaper [data-content-type=pbChart]').count(),
          0,
        );
        await shot(id);
      }
      await go('/documents/v8-service-1');
      await p.getByRole('button', { name: '수정', exact: true }).click();
      await p.locator('.bn-editor[contenteditable="true"]').waitFor();
      await p.getByRole('tab', { name: '블록', exact: true }).click();
      assert.equal(
        await p
          .getByText('누르면 커서가 있는 곳에 블록이 들어가요.', {
            exact: true,
          })
          .count(),
        0,
      );
      const choices = p.locator('.writeBlockChoices');
      assert.doesNotMatch(
        await choices.innerText(),
        /막대 차트|추이 차트|도넛 차트/,
      );
      assert.equal(
        await choices
          .locator('button span.mt-0')
          .first()
          .evaluate((el) => getComputedStyle(el).marginTop),
        '0px',
      );
      await choices.getByText('표', { exact: true }).click();
      const cell = p
        .locator('.bn-editor table tr')
        .first()
        .locator('td,th')
        .first();
      await cell.waitFor();
      assert.equal(
        await cell.evaluate((el) => getComputedStyle(el).borderRightWidth),
        '1px',
      );
      assert.equal(
        await cell.evaluate((el) => getComputedStyle(el).borderRightStyle),
        'solid',
      );
      await cell.scrollIntoViewIfNeeded();
      await shot('table-edit');
      await p.getByRole('button', { name: '저장', exact: true }).click();
      await p
        .getByText('저장하지 않은 변경사항', { exact: true })
        .waitFor({ state: 'hidden' });
      await p.getByRole('button', { name: '편집 마치기', exact: true }).click();
      await p.locator('[data-document-view=read]').waitFor();
      const readCell = p
        .locator('.bn-editor table tr')
        .first()
        .locator('td,th')
        .first();
      await readCell.waitFor();
      assert.equal(
        await readCell.evaluate((el) => getComputedStyle(el).borderRightWidth),
        '1px',
      );
      await readCell.scrollIntoViewIfNeeded();
      await shot('table-read');
      results.push({ width, passed: true });
      console.log('PASS CATALOG EDITOR', width);
    } catch (e) {
      results.push({ width, error: e.stack });
      console.error(width, e.message);
      await shot('failure').catch(() => {});
    } finally {
      await context.close();
      writeJSON(`${dir}/results.json`, results);
    }
  }
} finally {
  await browser.close();
}
if (results.some((r) => r.error)) process.exitCode = 1;
