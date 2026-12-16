// Browser integration with injected Document v2 responses; no production writes.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { chromium } = await import(
  pathToFileURL(process.env.IMPROVEMENT_TEST_PLAYWRIGHT_MODULE).href
);
const origin =
  process.env.IMPROVEMENT_TEST_WEB_ORIGIN ?? 'http://localhost:4311';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  timezoneId: 'Asia/Seoul',
});
const page = await context.newPage(),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const id = '10000000-0000-4000-8000-000000000001',
  other = '10000000-0000-4000-8000-000000000002';
const user = {
  id,
  login_id: 'staff@example.test',
  name: '담당 직원',
  role: 'STAFF',
  department_key: 'service',
  is_active: true,
  must_change_password: false,
  created_at: '2026-12-01T00:00:00Z',
  version: 1,
};
const csrf = 'x'.repeat(32),
  track = 'actual-track';
const course = {
  track_id: track,
  title: '서버에서 전달된 강좌',
  category_name: '수학',
  difficulty: 'basic',
};
const content = {
  content_id: 'actual-video',
  title: '실제 영상 수업',
  content_type: 'video',
};
let records = [],
  failRead = false,
  failWrite = false,
  conflict = false;
const writes = [];
await context.route('**/v2/**', async (route) => {
  const req = route.request(),
    url = new URL(req.url()),
    path = url.pathname.replace(/^.*\/v2/, '');
  const reply = (body, status = 200) =>
    route.fulfill({
      status,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'Content-Type,X-CSRF-Token',
        'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      },
      contentType: 'application/json',
      body: status === 204 ? '' : JSON.stringify(body),
    });
  if (req.method() === 'OPTIONS') return reply(null, 204);
  if (path === '/auth/me') return reply({ user, csrf_token: csrf });
  if (path === '/documents') return reply({ items: [], next_cursor: null });
  if (path === '/notifications')
    return reply({ items: [], next_cursor: null, unread_count: 0 });
  if (path === '/learning/courses')
    return reply({ items: [course], next_cursor: null });
  if (path === '/learning/courses/' + track)
    return reply({ ...course, contents: [content] });
  if (path.startsWith('/learning/courses/' + track + '/improvements')) {
    if (req.method() === 'GET') {
      if (failRead)
        return reply(
          {
            code: 'UNAVAILABLE',
            message: '개선 기록 연결 실패',
            trace_id: 'test',
          },
          503,
        );
      return reply({
        items: records.map((r) => ({
          ...r,
          editable: r.author.id === user.id || user.role === 'LEAD',
        })),
        next_cursor: null,
      });
    }
    assert.equal(req.headers()['x-csrf-token'], csrf);
    const body = req.postDataJSON();
    writes.push({ method: req.method(), body });
    if (failWrite)
      return reply(
        {
          code: 'UNAVAILABLE',
          message: '개선 기록 저장 실패',
          trace_id: 'test',
        },
        503,
      );
    if (conflict)
      return reply(
        {
          code: 'VERSION_CONFLICT',
          message: '다른 사용자가 변경한 기록입니다.',
          trace_id: 'test',
        },
        409,
      );
    if (req.method() === 'DELETE') {
      assert.equal(body.version, records[0].version);
      records = [];
      return reply(null, 204);
    }
    if (req.method() === 'POST') {
      const { request_id: _, ...fields } = body;
      void _;
      records = [
        {
          ...fields,
          id: '30000000-0000-4000-8000-000000000001',
          track_id: track,
          author: { id: user.id, name: user.name },
          version: 1,
          created_at: '2026-12-16T00:00:00Z',
          updated_at: '2026-12-16T00:00:00Z',
          editable: true,
        },
      ];
    } else {
      assert.equal(body.version, records[0].version);
      records = [{ ...records[0], ...body, version: body.version + 1 }];
    }
    return reply(records[0], req.method() === 'POST' ? 201 : 200);
  }
  return reply(
    { code: 'NOT_FOUND', message: '검증 범위 밖', trace_id: 'test' },
    404,
  );
});
const listPath = '/departments/service/learning-logs/courses';
const dialog = page.getByRole('dialog');
async function select(name, text) {
  await dialog.getByRole('combobox', { name, exact: true }).click();
  await page.getByRole('option', { name: text, exact: true }).click();
}
try {
  await page.goto(origin + listPath);
  await page.getByRole('link', { name: /서버에서 전달된 강좌/ }).click();
  await page
    .getByRole('button', { name: '개선 기록 추가', exact: true })
    .click();
  await dialog
    .getByLabel('조치 내용', { exact: true })
    .fill('영상 자막을 보완합니다');
  await select('대상 수업', '실제 영상 수업');
  failWrite = true;
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await dialog.getByRole('alert').waitFor();
  assert.equal(
    await dialog.getByLabel('조치 내용', { exact: true }).inputValue(),
    '영상 자막을 보완합니다',
  );
  failWrite = false;
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(writes[0].body.request_id, writes[1].body.request_id);
  assert.equal(records[0].content_id, 'actual-video');
  await page.reload();
  await page.getByText('영상 자막을 보완합니다', { exact: true }).waitFor();
  await page.getByRole('button', { name: '수정', exact: true }).click();
  await select('상태', '완료');
  await dialog.getByLabel('조치 내용', { exact: true }).fill('자막 보완 완료');
  conflict = true;
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await dialog.getByRole('alert').waitFor();
  assert.equal(
    await dialog.getByLabel('조치 내용', { exact: true }).inputValue(),
    '자막 보완 완료',
  );
  conflict = false;
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(records[0].status, 'completed');
  assert.equal(records[0].version, 2);
  user.id = other;
  await page.reload();
  await page.getByText('자막 보완 완료', { exact: true }).waitFor();
  assert.equal(
    await page.getByRole('button', { name: '수정', exact: true }).count(),
    0,
  );
  user.role = 'LEAD';
  await page.reload();
  await page.getByRole('button', { name: '수정', exact: true }).click();
  await dialog.getByRole('button', { name: '삭제', exact: true }).click();
  assert.equal(records.length, 1);
  await dialog.getByRole('button', { name: '삭제 확인', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(records.length, 0);
  failRead = true;
  await page.reload();
  await page
    .getByRole('alert')
    .filter({ hasText: '개선 기록 연결 실패' })
    .waitFor();
  assert.equal(
    await page.getByText('아직 개선 기록이 없어요.', { exact: true }).count(),
    0,
  );
  failRead = false;
  await page.getByRole('button', { name: '다시 시도', exact: true }).click();
  await page.getByText('아직 개선 기록이 없어요.', { exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole('button', { name: '개선 기록 추가', exact: true })
    .click();
  await dialog
    .getByLabel('조치 내용', { exact: true })
    .fill('모바일 입력 확인');
  await page.screenshot({ path: '/tmp/papers-course-improvements-mobile.png' });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await dialog.getByRole('button', { name: '닫기', exact: true }).click();
  user.role = 'ADMIN';
  user.department_key = null;
  await page.reload();
  await page
    .getByText('강좌 로그는 서비스팀 화면이에요', { exact: true })
    .waitFor();
  assert.equal(
    await page
      .getByRole('button', { name: '개선 기록 추가', exact: true })
      .count(),
    0,
  );
  assert.deepEqual(errors, []);
  console.log(
    'PASS: real-ID route, create/retry key, reload, completion, version conflict/draft retention, staff/lead/admin controls, delete confirmation, outage/retry, mobile',
  );
} finally {
  await browser.close();
}
