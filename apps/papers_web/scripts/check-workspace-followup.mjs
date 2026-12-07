// Review regressions. All Identity/Document requests are mocked; no real mail or accounts.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const origin = process.env.PB_UI_URL || 'http://localhost:3960';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const cid = '11111111-1111-4111-8111-111111111111';
const sid = '22222222-2222-4222-8222-222222222222';
const sid2 = '33333333-3333-4333-8333-333333333333';
const failures = [];
const captures = '/tmp/pb-workspace-followup';
mkdirSync(captures, { recursive: true });
async function fixture(role = 'member', width = 1920) {
  const control = {
    user: 'one',
    company: cid,
    state: role === 'admin' ? 'complete' : 'required',
    failInvite: '',
    postDelay: 0,
    setupDelay: 0,
    denyCatalog: '',
    calls: [],
    posts: [],
  };
  const ctx = await browser.newContext({ viewport: { width, height: 1000 } });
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
    control.calls.push(path);
    const spaces = [sid, sid2].map((id, i) => ({
      id,
      companyId: cid,
      name: `팀 ${i + 1}`,
      role,
      color: '#c9d9c5',
      gameId: null,
    }));
    let status = 200,
      body = { items: [], nextCursor: null };
    if (path.endsWith('/auth/me'))
      body = {
        user: { id: control.user, name: '검사', email: 'test@example.test' },
        csrfToken: 'fixture',
        companies: [{ id: control.company, name: '회사', role }],
        spaces,
      };
    else if (path.endsWith('/account/profile'))
      body = {
        id: control.user,
        name: '검사',
        avatar: '',
        job: '',
        focus: '',
        hours: '',
        timezone: '서울',
        bio: '',
        notifications: {
          comments: true,
          documentStatus: true,
          reportArrival: true,
        },
      };
    else if (path.endsWith('/account/preferences'))
      body = {
        version: 1,
        compact: false,
        pinnedSpaces: [],
        favorites: [],
        recent: [],
      };
    else if (path.endsWith('/settings'))
      body = {
        ...spaces.find((s) => path.includes(s.id)),
        avatar: '',
        description: '',
        report: { enabled: false, notify: false, language: 'all' },
      };
    else if (/\/(templates|blocks)$/.test(path)) {
      if (control.denyCatalog && path.includes(control.denyCatalog)) {
        status = 403;
        body = { code: 'FORBIDDEN', message: '양식 접근 권한 없음' };
      } else
        body = {
          items: [
            {
              id: path.includes(sid2) ? 'unique-2' : 'unique-1',
              name: `주간 ${path.endsWith('/templates') ? '양식' : '블록'} ${path.includes(sid2) ? '2' : '1'}`,
              description: '검색용',
              category: '보고',
              version: 1,
              content: { schemaVersion: 1, blocks: [] },
              readOnly: true,
              authorId: null,
            },
          ],
          nextCursor: null,
        };
      if (status === 200) {
        for (const [id, label, readOnly] of [
          ['shared-id', '공통', true],
          ['company-id', '회사', false],
        ])
          body.items.push({
            ...body.items[0],
            id,
            readOnly,
            name: `주간 ${label} ${path.endsWith('/templates') ? '양식' : '블록'}`,
          });
      }
    } else if (path.endsWith('/administrator-setup')) {
      if (control.setupDelay)
        await new Promise((resolve) => setTimeout(resolve, control.setupDelay));
      body = {
        state: control.state,
        canInvite: true,
        pendingEmail: 'admin@example.test',
        expiresAt: '2026-12-10T10:00:00Z',
      };
    } else if (path.endsWith('/invites') && r.request().method() === 'POST') {
      control.posts.push(r.request().postDataJSON());
      if (control.state !== 'complete') control.state = 'invited';
      if (control.postDelay)
        await new Promise((resolve) => setTimeout(resolve, control.postDelay));
      if (control.failInvite === 'network') return r.abort();
      if (control.failInvite === 'conflict') {
        status = 409;
        body = { code: 'CONFLICT', message: '다른 초대가 이미 진행 중이에요.' };
      } else body = { token: `fixture-${control.posts.length}` };
    }
    return r.fulfill({
      status,
      headers,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  return { ctx, page, control, errors };
}
async function check(name, run, role = 'member', width = 1920) {
  if (process.env.PB_CHECK && !name.includes(process.env.PB_CHECK)) return;
  const f = await fixture(role, width);
  try {
    await run(f);
    assert.deepEqual(f.errors, []);
    console.log('PASS ' + name);
  } catch (e) {
    failures.push(name + ': ' + e.message);
  } finally {
    await f.ctx.close();
  }
}
async function focused(page, locator) {
  // Wait until Radix's exit focus restoration has run, not only React's render.
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.waitForFunction(
    (el) => document.activeElement === el,
    await locator.elementHandle(),
    { timeout: 3000 },
  );
}
async function menu(page) {
  await page.getByRole('button', { name: '메뉴', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  return dialog;
}
try {
  await check(
    'catalog search across spaces, filters, destinations and denied subset',
    async ({ page, control }) => {
      await page.goto(origin + '/search?q=' + encodeURIComponent('주간'));
      for (const title of [
        '주간 양식 1',
        '주간 양식 2',
        '주간 블록 1',
        '주간 블록 2',
      ])
        await page.getByRole('heading', { name: title, exact: true }).waitFor();
      for (const name of [
        '주간 공통 양식',
        '주간 공통 블록',
        '주간 회사 양식',
        '주간 회사 블록',
      ]) {
        assert.equal(
          await page.getByRole('heading', { name, exact: true }).count(),
          1,
          'shared catalog must occur once per kind',
        );
      }
      for (const id of [sid, sid2])
        for (const kind of ['templates', 'blocks'])
          assert(control.calls.includes(`/v1/spaces/${id}/${kind}`));
      await page.screenshot({
        animations: 'disabled',
        path: captures + '/search.png',
      });
      assert.equal(
        await page
          .getByRole('link')
          .filter({
            has: page.getByRole('heading', {
              name: '주간 양식 2',
              exact: true,
            }),
          })
          .getAttribute('href'),
        `/spaces/${sid2}/templates?q=unique-2`,
      );
      await page.getByRole('button', { name: '템플릿', exact: true }).click();
      assert.equal(
        await page
          .getByRole('heading', { name: '주간 블록 1', exact: true })
          .count(),
        0,
      );
      await page.getByLabel('스페이스', { exact: true }).selectOption(sid2);
      assert.equal(
        await page
          .getByRole('heading', { name: '주간 양식 1', exact: true })
          .count(),
        0,
      );
      await page
        .getByRole('heading', { name: '주간 양식 2', exact: true })
        .waitFor();
      const shared = page.getByRole('link').filter({
        has: page.getByRole('heading', {
          name: '주간 공통 양식',
          exact: true,
        }),
      });
      assert.equal(await shared.count(), 1);
      assert.equal(
        await shared.getAttribute('href'),
        `/spaces/${sid2}/templates?q=shared-id`,
      );
      control.denyCatalog = sid2;
      await page.reload();
      await page
        .getByRole('heading', { name: '주간 양식 1', exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole('heading', { name: '주간 양식 2', exact: true })
          .count(),
        0,
      );
      assert.equal(
        await page
          .getByRole('heading', { name: '주간 블록 2', exact: true })
          .count(),
        0,
      );
      assert.equal(
        await page
          .getByRole('navigation', { name: '홈 메뉴' })
          .getByRole('link', { name: '보드', exact: true })
          .count(),
        0,
      );
      control.denyCatalog = sid;
      await page.reload();
      await page
        .getByRole('heading', { name: '주간 양식 2', exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole('heading', { name: '주간 양식 1', exact: true })
          .count(),
        0,
      );
      for (const title of ['주간 공통 양식', '주간 회사 양식']) {
        const remaining = page.getByRole('link').filter({
          has: page.getByRole('heading', { name: title, exact: true }),
        });
        assert.equal(await remaining.count(), 1);
        assert(
          (await remaining.getAttribute('href')).startsWith(`/spaces/${sid2}/`),
        );
      }
    },
  );
  await check(
    'mobile global routes offer existing spaces and preserve permission-aware actions',
    async ({ page }) => {
      for (const path of ['/', '/calendar', '/me']) {
        await page.goto(origin + path);
        const d = await menu(page);
        if (path === '/calendar')
          await page.screenshot({
            animations: 'disabled',
            path: captures + '/mobile-spaces.png',
          });
        assert.equal(
          await d.getByRole('link', { name: /스페이스 추가하기/ }).count(),
          0,
        );
        await d.getByRole('link', { name: '팀 2', exact: true }).click();
        await page.waitForURL(`**/spaces/${sid2}/board`);
        const selected = await menu(page);
        await selected
          .getByRole('link', { name: '보드', exact: true })
          .waitFor();
        assert.equal(
          await selected
            .getByRole('link', { name: '팀 2', exact: true })
            .getAttribute('aria-current'),
          'page',
        );
        await selected.getByRole('link', { name: '홈', exact: true }).click();
        await page.waitForURL(origin + '/');
        const homeMenu = await menu(page);
        assert.equal(
          await homeMenu
            .getByRole('link', { name: '보드', exact: true })
            .count(),
          0,
        );
        await homeMenu
          .getByRole('link', { name: '팀 2', exact: true })
          .waitFor();
        await page.keyboard.press('Escape');
        await homeMenu.waitFor({ state: 'hidden' });
      }
    },
    'member',
    390,
  );
  await check(
    'local preview navigation and explicitly empty preview',
    async ({ page, ctx }) => {
      await ctx.addInitScript(() =>
        sessionStorage.setItem(
          'pb-spaces',
          JSON.stringify([
            {
              id: 'local',
              name: '로컬 검토 공간',
              color: '차콜',
              steamAppId: null,
            },
          ]),
        ),
      );
      await page.goto(origin + '/spaces/local/board');
      await page
        .getByRole('navigation', { name: '홈 메뉴' })
        .getByRole('link', { name: '보드', exact: true })
        .waitFor();
      await page.setViewportSize({ width: 390, height: 844 });
      const d = await menu(page);
      await d.getByRole('link', { name: '보드', exact: true }).waitFor();
      await d
        .getByRole('link', { name: '로컬 검토 공간', exact: true })
        .waitFor();
      await page.goto(origin + '/preview/home?state=empty');
      const empty = await menu(page);
      assert.equal(
        await empty.getByRole('link', { name: '보드', exact: true }).count(),
        0,
      );
      assert.equal(
        await empty
          .getByRole('link', { name: '로컬 검토 공간', exact: true })
          .count(),
        0,
      );
    },
  );
  for (const failure of ['conflict', 'network'])
    await check(
      'invitation ' + failure + ' remains visible when pending form closes',
      async ({ page, control }) => {
        control.failInvite = failure;
        await page.goto(origin + '/onboarding/administrator?company=' + cid);
        await page
          .getByRole('textbox', { name: '관리자 이메일', exact: true })
          .fill('new@example.test');
        await page
          .getByRole('button', { name: '초대 링크 만들기', exact: true })
          .click();
        await page
          .getByText('초대 수락을 기다리고 있어요', { exact: true })
          .waitFor();
        await page.locator('.administratorSetup [role=alert]').waitFor();
        await page.screenshot({
          path: captures + '/invite-' + failure + '.png',
        });
        assert.equal(control.posts.length, 1);
        assert.equal(
          await page
            .getByRole('textbox', { name: '관리자 초대 링크', exact: true })
            .count(),
          0,
        );
        await page
          .getByRole('button', { name: '초대 링크 다시 만들기', exact: true })
          .click();
        assert.equal(
          await page.locator('.administratorSetup [role=alert]').count(),
          0,
          'editing clears stale failure',
        );
        await page
          .getByRole('button', { name: '새 링크 만들기', exact: true })
          .click();
        const dialog = page.getByRole('dialog');
        await dialog.waitFor();
        assert.equal(control.posts.length, 1);
        await dialog.getByRole('button', { name: '취소', exact: true }).click();
        await dialog.waitFor({ state: 'hidden' });
        await page
          .locator('.administratorFormActions')
          .getByRole('button', { name: '취소', exact: true })
          .click();
        await focused(
          page,
          page.getByRole('button', {
            name: '초대 링크 다시 만들기',
            exact: true,
          }),
        );
        control.state = 'complete';
        await page.evaluate(() =>
          window.dispatchEvent(new Event('visibilitychange')),
        );
        await page
          .getByRole('heading', { name: '관리자 등록을 마쳤어요' })
          .waitFor();
        assert.equal(
          await page.locator('.administratorSetup [role=alert]').count(),
          0,
        );
      },
      'executive',
    );
  await check(
    'existing admin can issue a second invitation without reload',
    async ({ page, control }) => {
      control.postDelay = 350;
      await page.goto(origin + '/onboarding/administrator?company=' + cid);
      for (const email of ['first@example.test', 'second@example.test']) {
        await page
          .getByRole('textbox', { name: '관리자 이메일', exact: true })
          .fill(email);
        await page
          .getByRole('button', { name: '초대 링크 만들기', exact: true })
          .click();
        await page
          .getByRole('textbox', { name: '관리자 초대 링크', exact: true })
          .waitFor();
        await focused(
          page,
          page.getByRole('button', { name: '복사', exact: true }),
        );
        await page
          .getByRole('button', { name: '다른 관리자 초대하기', exact: true })
          .click();
        await page
          .getByRole('dialog')
          .getByRole('button', { name: '다음 초대', exact: true })
          .click();
        await focused(
          page,
          page.getByRole('textbox', { name: '관리자 이메일', exact: true }),
        );
        assert.equal(
          await page
            .getByRole('textbox', { name: '관리자 이메일', exact: true })
            .inputValue(),
          '',
        );
      }
      assert.deepEqual(
        control.posts.map((p) => p.email),
        ['first@example.test', 'second@example.test'],
      );
    },
    'admin',
  );
  await check(
    'pending invitation switches to form, confirms replacement and automatically completes',
    async ({ page, control }) => {
      control.postDelay = 350;
      control.state = 'invited';
      await page.goto(origin + '/onboarding/administrator?company=' + cid);
      await page
        .getByRole('region', { name: '초대 대기', exact: true })
        .waitFor();
      assert.equal(
        await page.getByRole('button', { name: '등록 상태 새로고침' }).count(),
        0,
      );
      assert.equal(await page.locator('.administratorCompany').count(), 0);
      assert.equal(await page.locator('.administratorStepArrow').count(), 2);
      for (const width of [1920, 390, 320]) {
        await page.setViewportSize({
          width,
          height: width === 1920 ? 1080 : 844,
        });
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        await page.screenshot({
          animations: 'disabled',
          path: captures + '/administrator-pending-' + width + '.png',
        });
      }
      await page
        .getByRole('button', { name: '초대 링크 다시 만들기', exact: true })
        .click();
      assert.equal(
        await page
          .getByRole('region', { name: '초대 대기', exact: true })
          .count(),
        0,
      );
      const email = page.getByRole('textbox', {
        name: '관리자 이메일',
        exact: true,
      });
      assert(await email.evaluate((el) => el === document.activeElement));
      await email.fill('replacement@example.test');
      await page.screenshot({
        animations: 'disabled',
        path: captures + '/administrator-replace-320.png',
      });
      await page
        .getByRole('button', { name: '새 링크 만들기', exact: true })
        .click();
      const dialog = page.getByRole('dialog');
      await dialog.waitFor();
      assert.equal(control.posts.length, 0);
      assert(
        await dialog
          .getByRole('button', { name: '취소', exact: true })
          .evaluate((el) => el === document.activeElement),
      );
      await page.screenshot({
        animations: 'disabled',
        path: captures + '/administrator-confirm-320.png',
      });
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(control.posts.length, 0);
      await page
        .getByRole('button', { name: '새 링크 만들기', exact: true })
        .click();
      await dialog
        .getByRole('button', { name: '새 링크 만들기', exact: true })
        .click();
      await page
        .getByRole('textbox', { name: '관리자 초대 링크', exact: true })
        .waitFor();
      await focused(
        page,
        page.getByRole('button', { name: '복사', exact: true }),
      );
      assert.deepEqual(control.posts, [
        {
          email: 'replacement@example.test',
          role: 'admin',
          replacePending: true,
        },
      ]);
      await page.screenshot({
        animations: 'disabled',
        path: captures + '/administrator-link-320.png',
      });
      control.state = 'complete';
      await page
        .getByRole('heading', { name: '관리자 등록을 마쳤어요' })
        .waitFor({ timeout: 20000 });
      assert.equal(
        await page
          .getByRole('textbox', { name: '관리자 초대 링크', exact: true })
          .count(),
        0,
      );
      await page.emulateMedia({ reducedMotion: 'reduce' });
      assert.equal(
        await page
          .locator('.administratorStage')
          .evaluate((el) => getComputedStyle(el).animationName),
        'none',
      );
      await page.screenshot({
        animations: 'disabled',
        path: captures + '/administrator-complete-320.png',
      });
    },
    'executive',
  );
  await check(
    'replacement failure restores email focus and describes the error',
    async ({ page, control }) => {
      control.postDelay = 350;
      control.state = 'invited';
      control.failInvite = 'conflict';
      await page.goto(origin + '/onboarding/administrator?company=' + cid);
      await page
        .getByRole('button', { name: '초대 링크 다시 만들기', exact: true })
        .click();
      await page
        .getByRole('button', { name: '새 링크 만들기', exact: true })
        .click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: '새 링크 만들기', exact: true })
        .click();
      await page.locator('.administratorSetup [role=alert]').waitFor();
      const email = page.getByRole('textbox', {
        name: '관리자 이메일',
        exact: true,
      });
      await focused(page, email);
      assert.equal(
        await email.getAttribute('aria-describedby'),
        'administrator-invite-error',
      );
      assert.equal(control.posts.length, 1);
    },
    'executive',
  );
  await check(
    'slow status refresh preserves the user-selected focus after a link appears',
    async ({ page, control }) => {
      await page.goto(origin + '/onboarding/administrator?company=' + cid);
      await page
        .getByRole('textbox', { name: '관리자 이메일', exact: true })
        .fill('next@example.test');
      control.setupDelay = 2000;
      await page
        .getByRole('button', { name: '초대 링크 만들기', exact: true })
        .click();
      await page
        .getByRole('textbox', { name: '관리자 초대 링크', exact: true })
        .waitFor();
      const home = page.getByRole('link', { name: '홈으로 이동', exact: true });
      await home.focus();
      await page.locator('.administratorStage[aria-busy=false]').waitFor();
      assert(await home.evaluate((el) => document.activeElement === el));
      const number = page.locator(
        '.administratorSteps [data-active=true] .administratorStepNumber',
      );
      assert.equal(
        await number.evaluate(
          (el) => getComputedStyle(el, '::before').animationName,
        ),
        'administrator-step-wave',
      );
      await page.emulateMedia({ reducedMotion: 'reduce' });
      assert.equal(
        await number.evaluate(
          (el) => getComputedStyle(el, '::before').animationName,
        ),
        'none',
      );
    },
    'admin',
  );
  await check(
    'account and company changes clear invitation secrets and inputs',
    async ({ page, control }) => {
      await page.goto(origin + '/onboarding/administrator');
      await page
        .getByRole('textbox', { name: '관리자 이메일', exact: true })
        .fill('first@example.test');
      await page
        .getByRole('button', { name: '초대 링크 만들기', exact: true })
        .click();
      await page
        .getByRole('textbox', { name: '관리자 초대 링크', exact: true })
        .waitFor();
      control.user = 'two';
      await page.evaluate(() =>
        window.dispatchEvent(new Event('visibilitychange')),
      );
      await page
        .getByRole('textbox', { name: '관리자 이메일', exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole('textbox', { name: '관리자 초대 링크', exact: true })
          .count(),
        0,
      );
      await page
        .getByRole('textbox', { name: '관리자 이메일', exact: true })
        .fill('unsent@example.test');
      control.company = sid2;
      await page.evaluate(() =>
        window.dispatchEvent(new Event('visibilitychange')),
      );
      await page.waitForFunction(
        () => document.querySelector('[name=administratorEmail]')?.value === '',
      );
      assert.equal(control.posts.length, 1);
    },
    'admin',
  );
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
