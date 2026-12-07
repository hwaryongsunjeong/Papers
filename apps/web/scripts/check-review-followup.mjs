import { verifyFixture } from '../../identity/scripts/email-fixture.mjs';
// Isolated local fixtures only. Requires Chrome + playwright-core via NODE_PATH.
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
const origin = 'http://localhost:3960',
  suffix = randomUUID(),
  password = 'Pb!' + randomUUID() + '7';
const tokens = new WeakMap();
async function request(ctx, service, path, method = 'GET', data, status = 200) {
  if (
    service === 'identity' &&
    path === '/auth/signup' &&
    status === 201 &&
    !data.emailVerificationId
  )
    data = {
      ...data,
      emailVerificationId: await verifyFixture(
        (p, m, b, s) => request(ctx, 'identity', p, m, b, s),
        data.email,
      ),
    };
  const response = await ctx.request.fetch(
    `http://localhost:${service === 'identity' ? 4010 : 4020}/v1${path}`,
    {
      method,
      data,
      headers: {
        Origin: origin,
        ...(method === 'GET' ? {} : { 'X-CSRF-Token': tokens.get(ctx) ?? '' }),
      },
    },
  );
  assert.equal(
    response.status(),
    status,
    `${method} ${path.replace(/invites\/[^/]+/, 'invites/[token]')}`,
  );
  const value = await response.json();
  if (value.csrfToken) tokens.set(ctx, value.csrfToken);
  return value;
}
try {
  const founder = await browser.newContext(),
    admin = await browser.newContext(),
    author = await browser.newContext(),
    reviewer = await browser.newContext();
  await request(founder, 'identity', '/auth/me');
  const adminEmail = `review-admin-${suffix}@example.test`;
  const registered = await request(
    founder,
    'identity',
    '/auth/signup',
    'POST',
    {
      email: `review-founder-${suffix}@example.test`,
      password,
      name: '검사 관리자',
      companyName: '회귀 ' + suffix,
    },
    201,
  );
  const company = registered.companyId;
  const bootstrap = await request(
    founder,
    'identity',
    `/companies/${company}/invites`,
    'POST',
    { email: adminEmail, role: 'admin' },
    201,
  );
  await request(admin, 'identity', '/auth/me');
  await request(
    admin,
    'identity',
    `/invites/${bootstrap.token}/accept`,
    'POST',
    { email: adminEmail, password, name: '검사 관리자' },
    201,
  );
  const space = await request(
    admin,
    'identity',
    `/companies/${company}/spaces`,
    'POST',
    { name: '회귀 스페이스' },
    201,
  );
  async function join(ctx, name, role) {
    const email = `review-${name}-${suffix}@example.test`;
    const invite = await request(
      admin,
      'identity',
      `/companies/${company}/invites`,
      'POST',
      { email, role, spaceIds: [space.id] },
      201,
    );
    await request(ctx, 'identity', '/auth/me');
    await request(
      ctx,
      'identity',
      `/invites/${invite.token}/accept`,
      'POST',
      { email, password, name },
      201,
    );
    const me = await request(ctx, 'identity', '/auth/me');
    return { email, id: me.user.id };
  }
  const writer = await join(author, 'author', 'member'),
    checker = await join(reviewer, 'reviewer', 'leader');
  const p = await author.newPage();
  p.setDefaultTimeout(12000);
  p.on('dialog', (d) => d.accept());
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(origin + '/workspace');
  await p.getByRole('button', { name: '회귀 스페이스', exact: true }).click();
  await p.getByRole('button', { name: '새 문서', exact: true }).click();
  await p.getByLabel('문서 제목', { exact: true }).fill('보관할 미저장 초안');
  await p.getByRole('combobox', { name: /^리뷰어/ }).selectOption(checker.id);
  await request(author, 'identity', '/auth/logout', 'POST', undefined, 201);
  await p.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await p.getByRole('heading', { name: '로그인', exact: true }).waitFor();
  async function login(email) {
    await p.getByLabel('이메일', { exact: true }).fill(email);
    await p.getByLabel('비밀번호', { exact: true }).fill(password);
    await p.getByRole('button', { name: '로그인', exact: true }).click();
  }
  await login(adminEmail);
  await p.getByRole('button', { name: '로그아웃', exact: true }).waitFor();
  assert.equal(
    await p.getByLabel('문서 제목', { exact: true }).count(),
    0,
    'another account must not see the draft',
  );
  assert.equal(
    await p.evaluate(() => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    }),
    false,
    'another principal must not get the owner draft warning',
  );
  await p.getByRole('button', { name: '로그아웃', exact: true }).click();
  await login(writer.email);
  await p.getByLabel('문서 제목', { exact: true }).waitFor();
  assert.equal(
    await p.getByLabel('문서 제목', { exact: true }).inputValue(),
    '보관할 미저장 초안',
  );
  await p
    .getByText('저장하지 않은 문서 초안을 복원했어요.', { exact: false })
    .waitFor();
  await p
    .getByRole('option', { name: 'reviewer', exact: true })
    .waitFor({ state: 'attached' });
  assert.equal(
    await p.getByRole('combobox', { name: /^리뷰어/ }).inputValue(),
    checker.id,
  );
  assert.equal(
    (await p.getByText('주간 보고', { exact: true }).count()) > 0,
    true,
    'restored catalog loads',
  );
  console.log(
    'PASS expired session preserves draft; other principal cannot see it; owner recovers it',
  );
  await p.getByRole('button', { name: '저장', exact: true }).click();
  await p.getByText('저장했어요.', { exact: true }).waitFor();
  await p
    .getByText('저장하지 않은 문서 초안을 복원했어요.', { exact: false })
    .waitFor({ state: 'hidden' });
  await p.getByLabel('문서 제목', { exact: true }).fill('복원 이후 새 편집');
  assert.equal(
    await p
      .getByText('저장하지 않은 문서 초안을 복원했어요.', { exact: false })
      .count(),
    0,
  );
  console.log(
    'PASS saving a recovered draft clears its banner for subsequent edits',
  );
  // Create a different document to test review comments without changing the unsaved draft.
  await request(author, 'identity', '/auth/me');
  const doc = await request(
    author,
    'document',
    `/spaces/${space.id}/documents`,
    'POST',
    {
      title: '코멘트 회귀 문서',
      reviewerId: checker.id,
      content: {
        schemaVersion: 1,
        blocks: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: '본문', styles: {} }],
          },
        ],
      },
    },
    201,
  );
  const r = await reviewer.newPage();
  r.setDefaultTimeout(12000);
  r.on('pageerror', (e) => errors.push(e.message));
  await r.goto(origin + '/workspace');
  await r.getByRole('button', { name: '회귀 스페이스', exact: true }).click();
  await r.getByRole('button', { name: /코멘트 회귀 문서/ }).click();
  const commentsPath = `/spaces/${space.id}/documents/${doc.id}/comments`;
  let posted = false;
  await r.route('**' + commentsPath, async (route) => {
    if (route.request().method() === 'POST') {
      posted = true;
      return route.continue();
    }
    if (posted) return route.abort('failed');
    return route.continue();
  });
  await r.getByLabel('코멘트', { exact: true }).fill('한 번만 등록');
  await r.getByRole('button', { name: '코멘트 등록', exact: true }).click();
  await r
    .getByText('댓글은 저장됐지만 목록을 갱신하지 못했어요.', { exact: false })
    .waitFor();
  assert.equal(await r.getByLabel('코멘트', { exact: true }).inputValue(), '');
  await r.unroute('**' + commentsPath);
  assert.equal(
    (await request(reviewer, 'document', commentsPath)).items.filter(
      (c) => c.body === '한 번만 등록',
    ).length,
    1,
  );
  console.log(
    'PASS acknowledged comment resets composer even when reload fails',
  );
  // Response loss after commit: keep input and lock resubmission until read reconciliation.
  await r.route('**' + commentsPath, async (route) => {
    if (route.request().method() === 'POST') {
      await route.fetch();
      return route.abort('failed');
    }
    return route.continue();
  });
  await r.getByLabel('코멘트', { exact: true }).fill('응답 유실 코멘트');
  await r.getByRole('button', { name: '코멘트 등록', exact: true }).click();
  await r
    .getByRole('button', { name: '등록 여부 확인', exact: true })
    .waitFor();
  assert.equal(
    await r
      .getByRole('button', { name: '코멘트 등록', exact: true })
      .isDisabled(),
    true,
  );
  await r.unroute('**' + commentsPath);
  await r.getByRole('button', { name: '등록 여부 확인', exact: true }).click();
  await r
    .getByRole('button', { name: '등록 여부 확인', exact: true })
    .waitFor({ state: 'hidden' });
  assert.equal(await r.getByLabel('코멘트', { exact: true }).inputValue(), '');
  assert.equal(
    (await request(reviewer, 'document', commentsPath)).items.filter(
      (c) => c.body === '응답 유실 코멘트',
    ).length,
    1,
  );
  console.log(
    'PASS lost POST response prevents repeat submit and reconciles saved comment',
  );
  // Request never reaches the service: keep input, allow explicit recovery after GET.
  for (const failure of ['network', 'unavailable']) {
    const body = `미전달 코멘트 ${failure}`;
    await r.route('**' + commentsPath, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      return failure === 'network'
        ? route.abort('failed')
        : route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({
              code: 'IDENTITY_UNAVAILABLE',
              message: '인증 서버 연결 실패',
            }),
          });
    });
    await r.getByLabel('코멘트', { exact: true }).fill(body);
    await r.getByRole('button', { name: '코멘트 등록', exact: true }).click();
    await r
      .getByRole('button', { name: '등록 여부 확인', exact: true })
      .waitFor();
    if (failure === 'network') {
      for (const missing of [true, false]) {
        await r.evaluate((missing) => {
          Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: missing
              ? undefined
              : {
                  writeText: async () => {
                    throw new DOMException('Denied', 'NotAllowedError');
                  },
                },
          });
        }, missing);
        await r.getByRole('button', { name: '내용 복사', exact: true }).click();
        await r
          .getByText('자동으로 복사하지 못했어요.', { exact: false })
          .waitFor();
        const selected = await r
          .getByLabel('코멘트', { exact: true })
          .evaluate((el) => ({
            text: el.value.slice(el.selectionStart, el.selectionEnd),
            focused: document.activeElement === el,
          }));
        assert.equal(selected.text, body);
        assert.equal(selected.focused, true);
      }
      console.log(
        'PASS missing/denied Clipboard API selects the read-only comment and shows manual copy guidance',
      );
    }
    const dialog = r.waitForEvent('dialog').then((d) => d.dismiss());
    await r.getByRole('button', { name: '목록', exact: true }).click();
    await dialog;
    assert.equal(
      await r.getByLabel('코멘트', { exact: true }).inputValue(),
      body,
    );
    await r.unroute('**' + commentsPath);
    await r
      .getByRole('button', { name: '등록 여부 확인', exact: true })
      .click();
    await r
      .getByRole('button', { name: '미등록으로 보고 다시 시도', exact: true })
      .waitFor();
    const confirm = r.waitForEvent('dialog').then((d) => d.accept());
    await r
      .getByRole('button', { name: '미등록으로 보고 다시 시도', exact: true })
      .click();
    await confirm;
    await r.getByRole('button', { name: '코멘트 등록', exact: true }).click();
    await r.waitForFunction(
      () => document.querySelector('textarea[name="body"]')?.value === '',
    );
    assert.equal(
      (await request(reviewer, 'document', commentsPath)).items.filter(
        (c) => c.body === body,
      ).length,
      1,
    );
  }
  console.log(
    'PASS never-delivered and 503 comments retain input, guard navigation, and support confirmed retry',
  );

  await r.getByLabel('코멘트', { exact: true }).fill('세션 복원 코멘트');
  await request(reviewer, 'identity', '/auth/logout', 'POST', undefined, 201);
  await r.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await r.getByRole('heading', { name: '로그인', exact: true }).waitFor();
  await r.getByLabel('이메일', { exact: true }).fill(checker.email);
  await r.getByLabel('비밀번호', { exact: true }).fill(password);
  await r.getByRole('button', { name: '로그인', exact: true }).click();
  await r.getByLabel('코멘트', { exact: true }).waitFor();
  assert.equal(
    await r.getByLabel('코멘트', { exact: true }).inputValue(),
    '세션 복원 코멘트',
  );
  await r.getByText('한 번만 등록', { exact: true }).waitFor();
  const discard = r.waitForEvent('dialog').then((d) => d.accept());
  await r.getByRole('button', { name: '입력 버리기', exact: true }).click();
  await discard;
  assert.equal(await r.getByLabel('코멘트', { exact: true }).inputValue(), '');
  console.log(
    'PASS comment draft survives session expiry; restored comments load; explicit discard clears input',
  );
  const pagingSpace = await request(
    admin,
    'identity',
    `/companies/${company}/spaces`,
    'POST',
    { name: '페이지 회귀', memberIds: [writer.id] },
    201,
  );
  for (let i = 0; i < 31; i++)
    await request(
      author,
      'document',
      `/spaces/${pagingSpace.id}/documents`,
      'POST',
      { title: `문서 페이지 검사 ${i}` },
      201,
    );
  const paging = await author.newPage();
  paging.on('dialog', (d) => d.accept());
  paging.on('pageerror', (e) => errors.push(e.message));
  await paging.goto(origin + '/workspace');
  await paging
    .getByRole('button', { name: '페이지 회귀', exact: true })
    .click();
  await paging.getByRole('button', { name: '다음 문서', exact: true }).click();
  await paging
    .getByRole('button', { name: '처음 문서', exact: true })
    .waitFor();
  assert.equal(
    await paging.getByRole('button', { name: /문서 페이지 검사/ }).count(),
    1,
  );
  await paging.getByRole('button', { name: /문서 페이지 검사/ }).click();
  await paging.getByRole('button', { name: '초안 삭제', exact: true }).click();
  await paging
    .getByRole('button', { name: /문서 페이지 검사/ })
    .nth(29)
    .waitFor();
  assert.equal(
    await paging.getByRole('button', { name: /문서 페이지 검사/ }).count(),
    30,
  );
  assert.equal(
    await paging
      .getByRole('button', { name: '처음 문서', exact: true })
      .count(),
    0,
  );
  await request(admin, 'identity', `/spaces/${pagingSpace.id}`, 'DELETE', {
    confirmName: '페이지 회귀',
  });
  await paging.close();
  console.log(
    'PASS deleting the last document on a later page returns to the first 30 documents',
  );
  await request(admin, 'identity', `/spaces/${space.id}`, 'DELETE', {
    confirmName: '회귀 스페이스',
  });
  await p.evaluate(() => window.dispatchEvent(new Event('visibilitychange')));
  await p
    .getByText('스페이스 접근 상태가 변경됐어요.', { exact: false })
    .waitFor();
  const download = await Promise.all([
    p.waitForEvent('download'),
    p.getByRole('button', { name: '초안 내려받기', exact: true }).click(),
  ]);
  assert.equal(download[0].suggestedFilename(), 'papers-unsaved-draft.json');
  const exported = JSON.parse(await readFile(await download[0].path(), 'utf8'));
  assert.equal(exported.title, '복원 이후 새 편집');
  assert.deepEqual(errors, []);
  console.log(
    'PASS removed space retains recoverable draft; no runtime errors',
  );
} finally {
  await browser.close();
}
