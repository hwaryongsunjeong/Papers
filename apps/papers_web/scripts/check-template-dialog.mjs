// Requires playwright-core and local Chrome. PB_UI_URL selects the preview server.
// No user account or real service writes: each run uses a fresh browser context.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright-core');
import assert from 'node:assert/strict';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: 'reduce',
    });
    await p.route('https://**', (r) => r.abort());
    p.setDefaultTimeout(12000);
    const base = process.env.PB_UI_URL || 'http://localhost:3960';
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(base + '/spaces/demo/templates');
    await p.getByRole('button', { name: '새 템플릿', exact: true }).click();
    const dialog = p
      .getByRole('dialog')
      .filter({ has: p.locator('.templateComposer') });
    const name = dialog.getByRole('textbox', {
      name: /^양식 이름/,
    });
    const body = dialog.getByRole('textbox', {
      name: '문서 본문',
      exact: true,
    });
    await name.fill('원본 저장 보호');
    await body.fill('기존 본문 보존');
    await dialog
      .getByRole('button', { name: '템플릿 저장', exact: true })
      .click();
    const panel = p.getByRole('complementary', {
      name: '원본 저장 보호 미리보기',
    });
    await panel.waitFor();
    const original = await p.evaluate(() =>
      sessionStorage.getItem('pb-ui-demo/custom-templates'),
    );
    await panel
      .getByRole('button', { name: '템플릿 편집', exact: true })
      .click();
    await name.fill('저장 전 변경');
    await body.fill('수정한 본문');
    await body.press('ControlOrMeta+End');
    await p.keyboard.press('Enter');
    await p.keyboard.press('/');
    await p.getByRole('option', { name: /^이미지 / }).click();
    const url = p.locator('[data-test="embed-input"]');
    await url.waitFor();
    await url.fill('https://example.com/protected-image.png');
    await p.keyboard.press('Escape');
    await p.locator('.bn-panel').waitFor({ state: 'hidden' });
    assert.equal(
      await dialog.isVisible(),
      true,
      'image Escape keeps template editor',
    );
    assert.equal(await name.inputValue(), '저장 전 변경');
    assert.equal(
      await p.evaluate(() =>
        sessionStorage.getItem('pb-ui-demo/custom-templates'),
      ),
      original,
    );
    console.log('PASS image panel Escape preserves draft and stored original');
    // An empty image block has its own insertion button after dismissing the panel.
    await dialog.getByText('이미지 추가', { exact: true }).click();
    await url.fill('https://example.com/protected-image.png');
    await p
      .locator('.bn-panel')
      .getByRole('button', { name: '이미지 삽입', exact: true })
      .click();
    await p.locator('.bn-panel').waitFor({ state: 'hidden' });
    assert.equal(
      await dialog.isVisible(),
      true,
      'inner image submit does not save template',
    );
    assert.equal(
      await p.evaluate(() =>
        sessionStorage.getItem('pb-ui-demo/custom-templates'),
      ),
      original,
    );
    await dialog
      .getByRole('button', { name: '템플릿 저장', exact: true })
      .click();
    await p
      .getByRole('complementary', { name: '저장 전 변경 미리보기' })
      .waitFor();
    const saved = await p.evaluate(() =>
      sessionStorage.getItem('pb-ui-demo/custom-templates'),
    );
    assert.ok(saved.includes('https://example.com/protected-image.png'));
    console.log(
      'PASS image insertion stays unsaved until explicit template save and URL persists',
    );
    await p
      .locator('.libraryPreview')
      .getByRole('button', { name: '템플릿 편집', exact: true })
      .click();
    const beforeLink = await p.evaluate(() =>
      sessionStorage.getItem('pb-ui-demo/custom-templates'),
    );
    await name.fill('링크 저장 보호');
    await body.fill('링크로 만들 텍스트');
    await body.press('ControlOrMeta+A');
    await dialog
      .getByRole('button', { name: '링크 삽입', exact: true })
      .click();
    const linkUrl = p
      .getByRole('dialog', { name: '링크 삽입', exact: true })
      .getByLabel('링크 주소');
    await linkUrl.fill('https://example.com/preserved-link');
    await linkUrl.press('Enter');
    assert.equal(
      await dialog.isVisible(),
      true,
      'inner link Enter does not save template',
    );
    assert.equal(
      await p.evaluate(() =>
        sessionStorage.getItem('pb-ui-demo/custom-templates'),
      ),
      beforeLink,
    );
    await dialog
      .getByRole('button', { name: '템플릿 저장', exact: true })
      .click();
    await p
      .getByRole('complementary', { name: '링크 저장 보호 미리보기' })
      .waitFor();
    assert.ok(
      (
        await p.evaluate(() =>
          sessionStorage.getItem('pb-ui-demo/custom-templates'),
        )
      ).includes('https://example.com/preserved-link'),
    );
    console.log(
      'PASS link Enter keeps original unchanged until explicit save and URL persists',
    );

    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
