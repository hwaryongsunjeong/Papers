// Local services only: the signed-in editor from new draft to approval.
// Unique fixture accounts; credentials stay in memory.
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import {
  verifyFixture,
  mailbox,
} from '../../identity/scripts/email-fixture.mjs';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const origin = 'http://localhost:3960',
  api = 'http://localhost:4010/v1',
  run = Date.now(),
  password = 'Pb!' + randomUUID();
const agreements = { terms: '2026-12-03', privacy: '2026-12-03' };
const b = await chromium.launch({ channel: 'chrome', headless: true });
async function call(ctx, path, body) {
  const me = await (await ctx.request.get(api + '/auth/me')).json();
  const r = await ctx.request.post(api + path, {
    headers: { Origin: origin, 'X-CSRF-Token': me.csrfToken },
    data: body,
  });
  assert.ok(r.ok(), path + ' ' + r.status());
  return r.json();
}
const verify = (c, email) =>
  verifyFixture((p, _m, body) => call(c, p, body), email);
try {
  const owner = await b.newContext(),
    admin = await b.newContext(),
    member = await b.newContext({ viewport: { width: 1728, height: 1000 } });
  const o = `fl-owner-${run}@example.test`,
    a = `fl-admin-${run}@example.test`,
    m = `fl-member-${run}@example.test`;
  await call(owner, '/auth/register', {
    name: '대표',
    email: o,
    password,
    agreements,
    emailVerificationId: await verify(owner, o),
  });
  const { companyId } = await call(owner, '/companies', {
    name: '깜빡임 확인',
    employeeRange: '1-5',
    requestId: randomUUID(),
  });
  await call(owner, `/companies/${companyId}/admin-invitation-batches`, {
    emails: [a],
    requestId: randomUUID(),
  });
  let secret;
  for (let i = 0; i < 60 && !secret; i++) {
    secret = (await mailbox(a).catch(() => null))?.inviteUrl?.split('/').pop();
    if (!secret) await new Promise((r) => setTimeout(r, 500));
  }
  await call(admin, '/auth/register', {
    name: '관리자',
    email: a,
    password,
    agreements,
    adminInvitationToken: secret,
  });
  const inv = await (await admin.request.get(api + '/auth/invitations')).json();
  await call(admin, `/auth/invitations/${inv.invitations[0].id}/accept`, {});
  await call(admin, `/companies/${companyId}/spaces`, { name: '확인 공간' });
  const spaceId = (await (await admin.request.get(api + '/auth/me')).json())
    .spaces[0].id;
  const mi = await call(admin, `/companies/${companyId}/invites`, {
    email: m,
    role: 'member',
    spaceIds: [spaceId],
  });
  await call(member, `/invites/${mi.token}/accept`, {
    email: m,
    name: '팀원',
    password,
  });
  const lead = await b.newContext({ viewport: { width: 1728, height: 1000 } });
  const l = `ed-lead-${run}@example.test`;
  const li = await call(admin, `/companies/${companyId}/invites`, {
    email: l,
    role: 'leader',
    spaceIds: [spaceId],
  });
  await call(lead, `/invites/${li.token}/accept`, {
    email: l,
    name: '검토 팀장',
    password,
  });
  const peer = await b.newContext();
  const peerEmail = `ed-peer-${run}@example.test`;
  const peerInvite = await call(admin, `/companies/${companyId}/invites`, {
    email: peerEmail,
    role: 'member',
    spaceIds: [spaceId],
  });
  await call(peer, `/invites/${peerInvite.token}/accept`, {
    email: peerEmail,
    name: '참조 동료',
    password,
  });
  const out = process.env.PB_UI_OUT || '/tmp/pb-server-editor',
    errors = [];
  mkdirSync(out, { recursive: true });
  const page = async (c) => {
    const p = await c.newPage();
    p.setDefaultTimeout(15000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('dialog', (d) => d.accept());
    return p;
  };
  const p = await page(member),
    r = await page(lead);
  const docs = async () =>
    (
      await (
        await member.request.get(
          `http://localhost:4020/v1/spaces/${spaceId}/documents`,
        )
      ).json()
    ).items;
  const overflow = (x) =>
    x.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const base = `${origin}/spaces/${spaceId}`;
  await p.goto(base + '/docs/new/edit', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: '초안 만들기', exact: true }).waitFor();
  assert.equal((await docs()).length, 0, '열기만으로 만들면 안 됨');
  await p.screenshot({ path: `${out}/131-start.png` });
  await p.getByRole('button', { name: '초안 만들기', exact: true }).click();
  await p.getByLabel('문서 제목', { exact: true }).waitFor();
  await p.locator('.bn-editor').waitFor();
  console.log('PASS 새 문서: 열기만으로 저장 안 됨 → 초안 만들기 → 에디터');
  await p
    .getByLabel('문서 제목', { exact: true })
    .fill('디자인 복구 확인 보고');
  await p.locator('.bn-editor').click();
  await p.keyboard.type('본문 첫 문장입니다.');
  await p.getByRole('button', { name: '리뷰어 추가', exact: true }).click();
  await p.getByRole('dialog').getByText('검토 팀장', { exact: true }).click();
  await p
    .getByRole('dialog')
    .getByRole('button', { name: '확인', exact: true })
    .click();
  await p.getByRole('button', { name: '참조자 추가', exact: true }).click();
  await p
    .getByRole('dialog')
    .getByRole('button', { name: '전체 추가', exact: true })
    .click();
  await p.screenshot({ path: `${out}/131-picker.png` });
  await p
    .getByRole('dialog')
    .getByRole('button', { name: '확인', exact: true })
    .click();
  const request = p
    .locator('.writeHeaderActions')
    .getByRole('button', { name: '검토 요청' });
  assert(await request.isDisabled(), '저장 전 검토 요청 불가');
  await p
    .locator('.writeHeaderActions')
    .getByRole('button', { name: '저장', exact: true })
    .click();
  await p.getByText('저장했어요.', { exact: true }).waitFor();
  await p.reload({ waitUntil: 'networkidle' });
  await p.getByLabel('문서 제목', { exact: true }).waitFor();
  assert.equal(
    await p.getByLabel('문서 제목', { exact: true }).inputValue(),
    '디자인 복구 확인 보고',
  );
  await p.getByRole('button', { name: '검토 팀장 리뷰어 제거' }).waitFor();
  await p.getByRole('button', { name: '검토 팀장 참조자 제거' }).waitFor();
  await p.getByRole('button', { name: '참조 동료 참조자 제거' }).waitFor();
  assert((await p.locator('.bn-editor').innerText()).includes('본문 첫 문장'));
  assert.equal(await p.getByText('우선순위').count(), 0);
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/131-edit-1728.png` });
  console.log('PASS 제목·본문·리뷰어·참조자 저장 후 유지, 우선순위 없음');
  // block insert and template apply
  await p.getByRole('tab', { name: '블록', exact: true }).click();
  const before = await p.locator('.bn-block').count();
  await p.locator('.writeBlockChoices button').first().click();
  await p.waitForTimeout(500);
  assert((await p.locator('.bn-block').count()) > before, '블록 삽입');
  await p.getByRole('tab', { name: '템플릿', exact: true }).click();
  await p.locator('.writeTemplateRow').first().hover();
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/131-templates.png` });
  await p.locator('.writeTemplateRow').first().click();
  await p
    .getByRole('dialog')
    .getByRole('button', { name: '확인', exact: true })
    .click();
  await p.waitForTimeout(800);
  assert(
    !(await p.locator('.bn-editor').innerText()).includes('본문 첫 문장'),
    '템플릿 적용',
  );
  await p
    .locator('.writeHeaderActions')
    .getByRole('button', { name: '저장', exact: true })
    .click();
  await p.getByText('저장했어요.', { exact: true }).waitFor();
  console.log('PASS 블록 삽입, 템플릿 확인 창 → 적용 → 저장');
  for (const width of [1280, 390]) {
    await p.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    await p.waitForTimeout(500);
    assert((await overflow(p)) <= 1, 'overflow ' + width);
    await p.screenshot({ path: `${out}/131-edit-${width}.png` });
  }
  await p.setViewportSize({ width: 1728, height: 1000 });
  const longTitle = '아주긴제목'.repeat(60);
  await p.getByLabel('문서 제목', { exact: true }).fill(longTitle);
  await p
    .locator('.writeHeaderActions')
    .getByRole('button', { name: '저장', exact: true })
    .click();
  await p.getByRole('status').filter({ hasText: '저장했어요.' }).waitFor();
  const reachable = async (x, selector, label) => {
    for (const width of [1728, 1280, 390]) {
      await x.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await x.waitForTimeout(400);
      for (const button of await x.locator(selector).all()) {
        const box = await button.boundingBox();
        assert(
          box && box.x >= 0 && box.x + box.width <= width,
          `${label} ${width}: header action off screen ${JSON.stringify(box)}`,
        );
      }
      assert((await overflow(x)) <= 1, `${label} ${width}: overflow`);
    }
    await x.setViewportSize({ width: 1728, height: 1000 });
  };
  await reachable(p, '.writeHeaderActions button', 'writing');
  console.log('PASS 300자 제목에서도 상단 저장·검토 요청이 화면 안에 있다');
  await p
    .locator('.writeHeaderActions')
    .getByRole('button', { name: '검토 요청' })
    .click();
  await p
    .getByRole('dialog')
    .getByRole('button', { name: '검토 요청', exact: true })
    .click();
  await p.locator('[data-document-paper=read]').waitFor();
  const docId = (await docs())[0].id;
  const status = async () => (await docs())[0].status;
  assert.equal(await status(), 'review');
  await r.goto(`${base}/docs/${docId}`, { waitUntil: 'networkidle' });
  await r.locator('[data-document-paper=read]').waitFor();
  await r
    .getByLabel('코멘트', { exact: true })
    .fill('수치 근거를 적어 주세요.');
  await r.getByRole('button', { name: '코멘트 등록' }).click();
  await r.getByText('수치 근거를 적어 주세요.').first().waitFor();
  await r.waitForTimeout(600);
  await r.screenshot({ path: `${out}/131-review.png` });
  await reachable(r, '.docViewHeaderActions button', 'reading');
  // a failed rejection keeps the typed reason
  await r.route('**/documents/*/reject', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
      },
      body: JSON.stringify({ code: 'UNAVAILABLE', message: '반려 연결 실패' }),
    }),
  );
  await r
    .locator('.docViewHeaderActions')
    .getByRole('button', { name: '반려', exact: true })
    .click();
  await r.getByRole('dialog').locator('textarea').fill('근거 보완이 필요해요.');
  await r.getByRole('dialog').getByRole('button', { name: '반려하기' }).click();
  await r.getByText('반려 연결 실패').waitFor();
  await r.unroute('**/documents/*/reject');
  await r
    .locator('.docViewHeaderActions')
    .getByRole('button', { name: '반려', exact: true })
    .click();
  assert.equal(
    await r.getByRole('dialog').locator('textarea').inputValue(),
    '근거 보완이 필요해요.',
    'reason kept after failure',
  );
  await r.getByRole('dialog').getByRole('button', { name: '반려하기' }).click();
  await r.waitForFunction(
    () => document.querySelector('.docViewStatus')?.textContent === '반려',
  );
  assert.equal(await status(), 'rejected');
  await p.goto(`${base}/docs/${docId}/edit`, { waitUntil: 'networkidle' });
  await p.locator('.serverThreadCard').waitFor();
  await p
    .locator('.serverThreadCard')
    .getByRole('button', { name: '답글', exact: true })
    .first()
    .click();
  await p.getByLabel('코멘트', { exact: true }).fill('보완해서 다시 올릴게요.');
  await p.getByRole('button', { name: '답글 등록' }).click();
  await p.getByText('보완해서 다시 올릴게요.').first().waitFor();
  assert.equal(
    await p
      .locator('.serverThreadCard textarea')
      .evaluate((e) => getComputedStyle(e).borderTopWidth),
    '1px',
    'comment border',
  );
  await p.screenshot({ path: `${out}/131-rejected.png`, fullPage: true });
  await p
    .locator('.writeHeaderActions')
    .getByRole('button', { name: '검토 요청' })
    .click();
  await p
    .getByRole('dialog')
    .getByRole('button', { name: '검토 요청', exact: true })
    .click();
  await p.locator('[data-document-paper=read]').waitFor();
  assert.equal(await status(), 'review');
  await r.reload({ waitUntil: 'networkidle' });
  await r
    .locator('.docViewHeaderActions')
    .getByRole('button', { name: '확정', exact: true })
    .click();
  await r.getByRole('dialog').getByRole('button', { name: '확정하기' }).click();
  await r.waitForFunction(
    () => document.querySelector('.docViewStatus')?.textContent === '확정',
  );
  assert.equal(await status(), 'approved');
  console.log('PASS 검토 요청 → 코멘트 → 반려(사유) → 답글 → 재요청 → 확정');
  await r.setViewportSize({ width: 390, height: 844 });
  await r.waitForTimeout(500);
  assert((await overflow(r)) <= 1, 'view overflow');
  await r.screenshot({ path: `${out}/131-view-390.png` });
  // delete a draft
  await p.goto(base + '/docs/new/edit', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: '초안 만들기', exact: true }).click();
  await p.getByRole('button', { name: '초안 삭제' }).click();
  await p.waitForURL('**/board');
  assert.equal((await docs()).length, 1);
  console.log('PASS 390 넘침 없음, 초안 삭제');
  assert.deepEqual(errors, [], 'page errors');
  console.log('pageerrors', errors);
} finally {
  await b.close();
}
