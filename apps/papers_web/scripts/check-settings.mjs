import { verifyInPage } from '../../identity/scripts/email-fixture.mjs';
// Local services must be running. Creates a unique test company, account and space.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const { randomBytes } = require('node:crypto');
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const errors = [];
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const p = await context.newPage();
  p.setDefaultTimeout(12000);
  p.on('pageerror', (error) => errors.push(error.message));
  p.on('dialog', (d) => d.accept());
  try {
    await p.goto('http://localhost:3960/workspace');
    await p
      .getByRole('button', { name: '새 회사 만들기', exact: true })
      .click();
    await p.locator('[name=name]').fill('설정 화면 데모');
    await p
      .locator('[name=email]')
      .fill('settings-' + Date.now() + '@example.test');
    await p
      .locator('[name=password]')
      .fill(randomBytes(24).toString('base64url'));
    await p
      .locator('[name=confirm]')
      .fill(await p.locator('[name=password]').inputValue());
    await p.getByLabel('전체 동의', { exact: true }).check();
    await verifyInPage(p);
    await p.getByRole('button', { name: '다음', exact: true }).click();
    await p.locator('[name=company]').fill('Papers 로컬 데모');
    await p.getByRole('button', { name: '회사 만들기', exact: true }).click();
    await p
      .getByRole('textbox', { name: '관리자 이메일', exact: true })
      .fill('settings-admin-' + Date.now() + '@example.test');
    const adminEmail = await p
      .getByRole('textbox', { name: '관리자 이메일', exact: true })
      .inputValue();
    await p
      .getByRole('button', { name: '초대 링크 만들기', exact: true })
      .click();
    const inviteLink = await p
      .getByLabel('관리자 초대 링크', { exact: true })
      .inputValue();
    await p.evaluate(async () => {
      const me = await (
        await fetch('http://localhost:4010/v1/auth/me', {
          credentials: 'include',
        })
      ).json();
      await fetch('http://localhost:4010/v1/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': me.csrfToken },
      });
    });
    await p.goto(inviteLink);
    await p.locator('[name=email]').fill(adminEmail);
    await p.locator('[name=name]').fill('설정 화면 데모');
    await p
      .locator('[name=password]')
      .fill(randomBytes(24).toString('base64url'));
    await p.getByRole('button', { name: '참여하기', exact: true }).click();
    await p.waitForURL('http://localhost:3960/');
    await p.goto('http://localhost:3960/workspace');
    await p.getByLabel('새 스페이스', { exact: true }).fill('라이브 운영');
    await p.getByRole('button', { name: '만들기', exact: true }).click();
    await p.getByRole('button', { name: '라이브 운영', exact: true }).click();
    await p.getByRole('link', { name: '스페이스 설정', exact: true }).waitFor();
    const settingUrl = await p
      .getByRole('link', { name: '스페이스 설정', exact: true })
      .getAttribute('href');
    await p.goto('http://localhost:3960/me');
    await p.getByLabel('직무', { exact: true }).fill('라이브 서비스 기획');
    await p.route('**/v1/auth/me', (route) => route.abort('failed'));
    await Promise.all([
      p.waitForRequest((request) => request.url().endsWith('/v1/auth/me')),
      p.evaluate(() => window.dispatchEvent(new Event('visibilitychange'))),
    ]);
    await p.waitForTimeout(900); // Includes the configured single read retry.
    assert.equal(
      await p.getByLabel('직무', { exact: true }).inputValue(),
      '라이브 서비스 기획',
      'session refresh failure must preserve the draft',
    );
    await p.unroute('**/v1/auth/me');
    await p.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
    console.log('PASS session refresh failure preserves unsaved settings');
    await p.getByLabel('집중하고 있는 업무').fill('겨울 업데이트 · 운영 개선');
    await p
      .getByLabel('소개', { exact: true })
      .fill(
        '동료들과 함께 더 나은 게임 경험을 만들어요. 운영 현황과 고객 피드백을 문서로 공유합니다.',
      );
    await p
      .getByRole('button', { name: '변경 사항 저장', exact: true })
      .click();
    await p
      .getByRole('status')
      .filter({ hasText: '변경 사항을 저장했어요.' })
      .waitFor();
    await p.locator('button[type=submit]:not(:disabled)').waitFor();
    await p.reload();
    await p.getByLabel('직무', { exact: true }).waitFor();
    assert.equal(
      await p.getByLabel('직무', { exact: true }).inputValue(),
      '라이브 서비스 기획',
    );
    mkdirSync('/tmp/pb-ux/settings', { recursive: true });
    await p.screenshot({
      path: '/tmp/pb-ux/settings/profile-pc.png',
      fullPage: true,
    });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.screenshot({
      path: '/tmp/pb-ux/settings/profile-mo.png',
      fullPage: true,
    });
    console.log(
      'Profile screenshots saved; job:',
      await p.getByLabel('직무', { exact: true }).inputValue(),
    );
    await p.setViewportSize({ width: 1440, height: 1000 });
    await p.goto('http://localhost:3960' + settingUrl);
    await p
      .getByLabel('설명', { exact: true })
      .fill('업데이트 계획과 라이브 운영 현황을 공유하는 공간입니다.');
    await p
      .getByRole('radio', { name: '로즈', exact: true })
      .check({ force: true });
    await p
      .getByRole('button', { name: '변경 사항 저장', exact: true })
      .click();
    await p
      .getByRole('status')
      .filter({ hasText: '변경 사항을 저장했어요.' })
      .waitFor();
    await p.locator('button[type=submit]:not(:disabled)').waitFor();
    await p.reload();
    await p.getByLabel('설명', { exact: true }).waitFor();
    assert.equal(
      await p.getByLabel('설명', { exact: true }).inputValue(),
      '업데이트 계획과 라이브 운영 현황을 공유하는 공간입니다.',
    );
    assert.equal(
      await p.getByRole('radio', { name: '로즈', exact: true }).isChecked(),
      true,
    );
    await p.screenshot({
      path: '/tmp/pb-ux/settings/space-pc.png',
      fullPage: true,
    });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.screenshot({
      path: '/tmp/pb-ux/settings/space-mo.png',
      fullPage: true,
    });
    await p.getByRole('tab', { name: '유저 반응 보고서', exact: true }).click();
    await p
      .getByRole('switch', { name: '유저 반응 보고서 받기', exact: true })
      .click();
    await p
      .getByRole('button', { name: '변경 사항 저장', exact: true })
      .click();
    await p
      .getByRole('status')
      .filter({ hasText: '변경 사항을 저장했어요.' })
      .waitFor();
    await p.locator('button[type=submit]:not(:disabled)').waitFor();
    await p.waitForTimeout(250);
    await p.screenshot({
      path: '/tmp/pb-ux/settings/report-mo.png',
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    console.log(
      'PASS profile / space / report settings persisted; no page errors',
    );
  } catch (e) {
    console.log(
      'Page:',
      p.url(),
      (await p.locator('body').innerText()).slice(-2300),
    );
    await p.screenshot({
      path: '/tmp/pb-ux/settings/last.png',
      fullPage: true,
    });
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
