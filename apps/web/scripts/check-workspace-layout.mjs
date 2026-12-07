// UI contract checks with mocked API responses: no accounts or mail are created.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const origin = process.env.PB_UI_URL || 'http://localhost:3960';
const out = '/tmp/pb-workspace-layout';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const failures = [];
const companyId = '11111111-1111-4111-8111-111111111111';
const spaceId = '22222222-2222-4222-8222-222222222222';
async function fixture(role = 'executive', spaces = false, width = 1920) {
  const control = { invited: false, posts: 0 };
  const ctx = await browser.newContext({ viewport: { width, height: 1080 } });
  const space = {
    id: spaceId,
    companyId,
    name: '우리 팀',
    role,
    color: '#c9d9c5',
    gameId: null,
  };
  const profile = {
    id: 'user',
    name: '김마루',
    avatar: '',
    bio: '',
    job: '',
    focus: '',
    hours: '09:00 - 18:00',
    timezone: '서울',
    notifications: {
      documentStatus: true,
      comments: true,
      reportArrival: true,
    },
  };
  await ctx.route(/:(4010|4020)\//, async (r) => {
    const headers = {
      'access-control-allow-origin': origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,x-csrf-token',
      'access-control-allow-methods': 'GET,POST,PATCH',
    };
    if (r.request().method() === 'OPTIONS')
      return r.fulfill({ status: 204, headers });
    const path = new URL(r.request().url()).pathname;
    let body = { items: [], nextCursor: null };
    if (path.endsWith('/auth/me'))
      body = {
        user: { id: 'user', name: profile.name, email: 'layout@example.test' },
        csrfToken: 'fixture',
        companies: [{ id: companyId, name: '테스트 회사', role }],
        spaces: spaces ? [space] : [],
      };
    else if (path.endsWith('/account/profile')) {
      if (r.request().method() === 'PATCH')
        Object.assign(profile, r.request().postDataJSON());
      body = profile;
    } else if (path.endsWith('/account/preferences'))
      body = {
        version: 1,
        compact: false,
        pinnedSpaces: [],
        favorites: [],
        recent: [],
      };
    else if (path.endsWith('/administrator-setup'))
      body = {
        state: control.invited ? 'invited' : 'required',
        canInvite: true,
        pendingEmail: 'admin@example.test',
      };
    else if (path.endsWith('/invites') && r.request().method() === 'POST') {
      control.posts++;
      control.invited = true;
      body = { token: 'local-fixture-link' };
    } else if (path.endsWith('/settings'))
      body = {
        ...space,
        description: '',
        avatar: '',
        report: { enabled: false, notify: false, language: 'all' },
      };
    return r.fulfill({
      status: 200,
      headers,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { ctx, page, errors, control };
}
async function check(name, run) {
  try {
    await run();
    console.log('PASS ' + name);
  } catch (e) {
    failures.push(name + ': ' + e.message);
  }
}
try {
  await check('empty home spacing, navigation and mascot', async () => {
    const { ctx, page, errors } = await fixture();
    try {
      await page.goto(origin);
      await page
        .getByRole('heading', { name: '참여 중인 스페이스가 없어요' })
        .waitFor();
      await page.screenshot({ path: out + '/home.png' });
      const nav = page.getByRole('navigation', { name: '홈 메뉴' });
      assert.deepEqual(await nav.locator('a,button').allTextContents(), [
        '홈',
        '캘린더',
      ]);
      await page
        .getByRole('button', { name: '스페이스 선택', exact: true })
        .click();
      await page.getByRole('menuitem', { name: /스페이스 추가하기/ }).waitFor();
      await page.keyboard.press('Escape');
      const folder = await page.locator('.emptyFolder').boundingBox();
      const shelf = await page.locator('.folderShelf').boundingBox();
      assert(
        folder.width <= 420 && folder.height <= 180,
        'folder is oversized',
      );
      assert(
        shelf.y + shelf.height - folder.y - folder.height >= 24,
        'folder bottom gap',
      );
      assert(
        await page
          .locator('.pb-home-styles-rail .tool.brand')
          .evaluate((el) => getComputedStyle(el).padding === '0px'),
      );
      const mascot = await page
        .locator('.pb-home-styles-rail .mascot')
        .boundingBox();
      const button = await page
        .locator('.pb-home-styles-rail .tool.brand')
        .boundingBox();
      assert.equal(mascot.width, button.width);
      assert.equal(mascot.width, mascot.height);
      await page
        .locator('.pb-home-styles-main')
        .evaluate((el) => (el.scrollTop = el.scrollHeight));
      assert(
        await page.locator('.homeV3').evaluate((el) => {
          const main = el.closest('main');
          return (
            main.getBoundingClientRect().bottom -
              el.getBoundingClientRect().bottom >=
            24
          );
        }),
        'home bottom padding',
      );
      await page.screenshot({ path: out + '/home-bottom.png' });
      await page.setViewportSize({ width: 390, height: 844 });
      await page
        .locator('.pb-home-styles-main')
        .evaluate((el) => (el.scrollTop = 0));
      assert(
        await page
          .locator('.pb-home-styles-main')
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      );
      await page.screenshot({ path: out + '/home-390.png' });
      await page.getByRole('button', { name: '메뉴', exact: true }).click();
      await page
        .getByRole('dialog')
        .getByRole('link', { name: /스페이스 추가하기/ })
        .click();
      await page
        .getByText('스페이스는 회사 관리자가 만들 수 있어요.')
        .waitFor();
      assert.equal(await page.locator('form').count(), 0);
      assert.deepEqual(errors, []);
    } finally {
      await ctx.close();
    }
  });
  await check(
    'profile route resets scroll; form remains contained and saves',
    async () => {
      const { ctx, page, errors } = await fixture();
      try {
        await page.goto(origin);
        await page.locator('.homeV3').waitFor();
        await page
          .locator('.pb-home-styles-main')
          .evaluate((el) => (el.scrollTop = el.scrollHeight));
        await page.getByRole('button', { name: '내 계정 메뉴' }).click();
        await page
          .getByRole('menuitem', { name: '프로필', exact: true })
          .click();
        await page.getByLabel('이름', { exact: true }).waitFor();
        await page.getByRole('menu').waitFor({ state: 'hidden' });
        const heading = await page
          .getByRole('heading', { name: '내 프로필', exact: true })
          .boundingBox();
        assert(
          heading.y > 20 && heading.y < 230,
          'profile heading clipped or scroll retained',
        );
        assert(
          await page
            .locator('.serverSettings')
            .evaluate(
              (el) => el.getBoundingClientRect().height >= el.scrollHeight - 1,
            ),
          'settings background shrank',
        );
        await page.screenshot({ path: out + '/profile.png' });
        await page.getByLabel('이름', { exact: true }).fill('변경된 이름');
        await page.getByRole('button', { name: '변경 사항 저장' }).click();
        await page.getByRole('status').filter({ hasText: /저장/ }).waitFor();
        for (const width of [390, 320]) {
          await page.setViewportSize({ width, height: 844 });
          await page
            .locator('.pb-home-styles-main')
            .evaluate((el) => (el.scrollTop = 0));
          assert(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
          assert(
            await page
              .locator('.pb-home-styles-main')
              .evaluate((el) => el.scrollWidth <= el.clientWidth),
          );
          await page.screenshot({ path: out + '/profile-' + width + '.png' });
          await page.getByRole('button', { name: '메뉴', exact: true }).click();
          const dialog = page.getByRole('dialog');
          assert.equal(
            await dialog
              .getByRole('link', { name: '보드', exact: true })
              .count(),
            0,
          );
          await dialog
            .getByRole('link', { name: '캘린더', exact: true })
            .waitFor();
          await page.keyboard.press('Escape');
          await dialog.waitFor({ state: 'hidden' });
        }
        assert.deepEqual(errors, []);
      } finally {
        await ctx.close();
      }
    },
  );
  await check('administrator setup controls are compact', async () => {
    const { ctx, page, control } = await fixture();
    try {
      await page.goto(
        origin + '/onboarding/administrator?company=' + companyId,
      );
      await page
        .getByRole('textbox', { name: '관리자 이메일', exact: true })
        .waitFor();
      const button = page.getByRole('button', {
        name: '초대 링크 만들기',
        exact: true,
      });
      const box = await button.boundingBox();
      assert(box.height <= 42 && box.width < 300, 'oversized invite button');
      await page.screenshot({
        path: out + '/administrator.png',
        fullPage: true,
      });
      await page.setViewportSize({ width: 390, height: 844 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.screenshot({
        path: out + '/administrator-390.png',
        fullPage: true,
      });
      await page
        .getByRole('textbox', { name: '관리자 이메일', exact: true })
        .fill('admin@example.test');
      await button.click();
      await page
        .getByRole('textbox', { name: '관리자 초대 링크', exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole('textbox', { name: '관리자 이메일', exact: true })
          .count(),
        0,
      );
      assert.equal(control.posts, 1);
      await page.screenshot({
        path: out + '/administrator-link-390.png',
        fullPage: true,
      });
      await page.reload();
      await page
        .getByRole('button', { name: '초대 링크 다시 만들기', exact: true })
        .click();
      assert.equal(
        await page
          .getByRole('region', { name: '초대 대기', exact: true })
          .count(),
        0,
      );
      assert.equal(await page.getByRole('checkbox').count(), 0);
      const replace = page.getByRole('button', {
        name: '새 링크 만들기',
        exact: true,
      });
      await replace.click();
      const dialog = page.getByRole('dialog');
      await dialog.waitFor();
      assert.equal(
        control.posts,
        1,
        'opening confirmation must not revoke the invitation',
      );
      await dialog.getByRole('button', { name: '취소', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
      await page.screenshot({
        path: out + '/administrator-pending-390.png',
        fullPage: true,
      });
    } finally {
      await ctx.close();
    }
  });
  await check('administrator without a space can enter creation', async () => {
    const { ctx, page, errors } = await fixture('admin');
    try {
      await page.goto(origin);
      await page
        .getByRole('button', { name: '스페이스 선택', exact: true })
        .click();
      await page.getByRole('menuitem', { name: /스페이스 추가하기/ }).click();
      await page
        .getByRole('heading', { name: '스페이스 추가하기', exact: true })
        .waitFor();
      await page.locator('form').waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await ctx.close();
    }
  });
  await check(
    'explicit space selection and inaccessible-space guard',
    async () => {
      const { ctx, page, errors } = await fixture('admin', true);
      try {
        await page.goto(origin);
        await page.locator('.homeV3').waitFor();
        assert.equal(
          await page
            .getByRole('navigation', { name: '홈 메뉴' })
            .getByRole('link', { name: '보드', exact: true })
            .count(),
          0,
        );
        await page
          .getByRole('button', { name: '스페이스 선택', exact: true })
          .click();
        await page.getByRole('menuitem', { name: /우리 팀/ }).click();
        await page
          .getByRole('navigation', { name: '홈 메뉴' })
          .getByRole('link', { name: '보드', exact: true })
          .waitFor();
        await page.goto(
          origin + '/spaces/99999999-9999-4999-8999-999999999999/board',
        );
        await page.getByText(/접근할 수 없는 스페이스예요/).waitFor();
        assert.deepEqual(errors, []);
      } finally {
        await ctx.close();
      }
    },
  );
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
