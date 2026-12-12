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
const dir = `${output}/ui-details`;
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath });
const results = [];
const widths = (process.env.PAPERS_VISUAL_WIDTHS || '1920,1500,1024,768')
  .split(',')
  .map(Number);
for (const width of widths) {
  const { page: p, context } = await createPage(browser, width, 'LEAD', 'lab', {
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
    reducedMotion: 'no-preference',
    fixedTime: false,
  });
  p.setDefaultTimeout(20000);
  const shot = async (name) => {
    await p.screenshot({
      path: `${dir}/${width}-${name}.png`,
      animations: 'disabled',
    });
    results.push({ width, name });
  };
  const go = async (url) => {
    await p.goto(origin + url, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await settle(p);
  };
  try {
    await go('/ai-lab');
    const heading = p.getByRole('heading', {
      name: '비교할 질문을 준비해 주세요',
    });
    assert.equal(
      await heading.evaluate((el) => getComputedStyle(el).marginTop),
      '0px',
    );
    await p.getByRole('combobox', { name: '비교 모델 B', exact: true }).click();
    await shot('model-select');
    await p.keyboard.press('Escape');
    await p.getByLabel('평가 CSV 첨부').setInputFiles({
      name: 'selected.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('question\n분수를 설명하세요\n'),
    });
    await shot('csv-ready');
    await p.getByRole('button', { name: '비교하기', exact: true }).click();
    await p.waitForTimeout(300);
    const boxes = await p.locator('[data-model-card]').evaluateAll((els) =>
      els.map((el) => ({
        height: el.getBoundingClientRect().height,
        width: el.getBoundingClientRect().width,
      })),
    );
    const footerHeight = (await p.locator('[data-lab-actions]').boundingBox())
      .height;
    await shot('running');
    await p
      .getByRole('button', { name: '자세히 보기', exact: true })
      .first()
      .waitFor({ timeout: 20000 });
    await p.waitForTimeout(1500);
    const done = await p.locator('[data-model-card]').evaluateAll((els) =>
      els.map((el) => ({
        height: el.getBoundingClientRect().height,
        width: el.getBoundingClientRect().width,
      })),
    );
    assert.deepEqual(
      done,
      boxes,
      'Comparison completion must not resize cards',
    );
    assert.equal(
      (await p.locator('[data-lab-actions]').boundingBox()).height,
      footerHeight,
    );
    await shot('done');
    const detail = p
      .getByRole('button', { name: '자세히 보기', exact: true })
      .nth(1);
    await detail.click();
    await p.getByRole('dialog').waitFor();
    await p.waitForTimeout(450);
    await shot('nova-details');
    await p
      .getByRole('dialog')
      .getByRole('button', { name: '닫기', exact: true })
      .click();
    const exit = p.locator('[data-slot=dialog-content][data-state=closed]');
    assert.equal(
      await exit.count(),
      1,
      'Keep content mounted while exit animation runs',
    );
    assert.notEqual(
      await exit.evaluate((el) => getComputedStyle(el).animationName),
      'none',
    );
    await exit.waitFor({ state: 'detached' });
    await detail.click();
    await p
      .getByRole('dialog')
      .getByRole('button', { name: '보고서 작성하기', exact: true })
      .click();
    await p.locator('[data-lab-report]').waitFor();
    assert.match(await p.locator('[data-lab-report]').innerText(), /Nova/);
    assert.doesNotMatch(
      await p.locator('[data-lab-report]').innerText(),
      /Atlas|Lumen/,
    );
    await shot('single-model-report');
    await p.reload();
    await p.locator('[data-lab-report]').waitFor();
    assert.doesNotMatch(
      await p.locator('[data-lab-report]').innerText(),
      /Atlas|Lumen/,
    );
    const url = p.url();
    await p.getByRole('button', { name: '캘린더', exact: true }).click();
    const panel = p.locator('[data-tool-panel="calendar"]');
    await panel.waitFor();
    await p.waitForTimeout(450);
    assert.equal(p.url(), url);
    assert.equal(Math.round((await panel.boundingBox()).width), 360);
    await shot('calendar-panel-empty');
    await panel.getByRole('button', { name: '이전 달', exact: true }).click();
    await panel.getByRole('button', { name: '다음 달', exact: true }).click();
    await panel
      .getByRole('button', { name: '일정 등록하기', exact: true })
      .click();
    const form = p
      .getByRole('dialog')
      .filter({ has: p.getByRole('heading', { name: '새 일정' }) });
    await form
      .getByPlaceholder('일정 제목을 입력하세요')
      .fill('비교 결과 검토');
    await shot('panel-event-form');
    await form.getByRole('button', { name: '저장', exact: true }).click();
    await form.waitFor({ state: 'hidden' });
    await panel.getByRole('button', { name: /비교 결과 검토/ }).waitFor();
    await shot('calendar-panel-saved');
    await panel.getByRole('link', { name: '전체 캘린더' }).click();
    await p.locator('[data-calendar]').waitFor();
    await settle(p);
    await p.getByRole('button', { name: '내 일정 설정', exact: true }).click();
    const settings = p.getByRole('dialog');
    await settings
      .getByRole('button', { name: '보라 색상', exact: true })
      .click();
    await settings
      .getByRole('textbox', { name: '색상 코드', exact: true })
      .fill('#123');
    assert.equal(
      await settings
        .getByRole('textbox', { name: '색상 코드', exact: true })
        .evaluate((el) => el.checkValidity()),
      false,
    );
    await settings
      .getByRole('textbox', { name: '색상 코드', exact: true })
      .fill('#8665b5');
    await shot('calendar-colors');
    await settings.getByRole('button', { name: '저장', exact: true }).click();
    await settings.waitFor({ state: 'hidden' });
    await shot('calendar-month');
    for (const name of ['주', '일']) {
      await p.getByRole('tab', { name, exact: true }).click();
      await shot(`calendar-${name}`);
    }
    await go('/');
    await p.locator('[data-home-work-notes]').waitFor();
    await p
      .locator('[data-app-main]')
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    const gap = await p.evaluate(() => {
      const main = document.querySelector('[data-app-main]');
      const note = document.querySelector('[data-home-work-notes]');
      return (
        main.getBoundingClientRect().bottom -
        note.getBoundingClientRect().bottom
      );
    });
    assert.ok(gap >= 24, `Home bottom space: ${gap}`);
    await shot('home-bottom');
    await go('/departments/lab/board');
    const fullWidth = await p.evaluate(() => {
      const main = document.querySelector('[data-app-main]');
      const board = document.querySelector(
        '[aria-labelledby=department-board-title]',
      );
      return (
        main.clientWidth -
        parseFloat(getComputedStyle(main).paddingLeft) -
        parseFloat(getComputedStyle(main).paddingRight) -
        board.clientWidth
      );
    });
    assert.ok(
      Math.abs(fullWidth) < 2,
      `Board should fill main width: ${fullWidth}`,
    );
    await shot('board');
    console.log('PASS UI DETAILS', width);
  } catch (e) {
    results.push({ width, error: e.stack });
    await shot('failure').catch(() => {});
    console.error('FAIL UI DETAILS', width, e.message);
  } finally {
    await context.close();
    writeJSON(`${dir}/results.json`, results);
  }
}
await browser.close();
if (results.some((r) => r.error)) process.exitCode = 1;
