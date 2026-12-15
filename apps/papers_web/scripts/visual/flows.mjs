import assert from 'node:assert/strict';
import {
  chromium,
  executablePath,
  origin,
  createPage,
  settle,
} from './environment.mjs';
import { recorder } from './recorder.mjs';
const phase = process.argv[2] || 'before';
const { capture, inspect, failures, save } = recorder(phase);
const browser = await chromium.launch({ executablePath });
const selected = process.env.PAPERS_VISUAL_FLOWS?.split(',');
async function run(
  name,
  url,
  fn,
  { role = 'STAFF', department = 'service', width = 1366 } = {},
) {
  if (selected && !selected.includes(name)) return;
  width = Number(process.env.PAPERS_VISUAL_FLOW_WIDTH || width);
  const height = Number(
    process.env.PAPERS_VISUAL_FLOW_HEIGHT || (width === 1366 ? 768 : 1080),
  );
  const { context, page } = await createPage(
    browser,
    width,
    role,
    department,
    process.env.PAPERS_VISUAL_FLOW_WIDTH
      ? { viewport: { width, height }, hasTouch: width <= 1024 }
      : {},
  );
  const shot = (state) => capture(page, `flow-${name}-${state}`);
  try {
    await page.goto(origin + url, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await settle(page);
    await fn(page, shot);
    console.log('RECORDED FLOW', name);
  } catch (e) {
    failures.push({ name, error: e.stack });
    console.error('FAILED FLOW', name, e.message);
    await shot('failure').catch(() => {});
  } finally {
    await context.close();
    save();
  }
}
try {
  await run('shell', '/', async (p, s) => {
    const button = (name) => p.getByRole('button', { name, exact: true });
    if (await button('사이드바 펼치기').count())
      await button('사이드바 펼치기').click();
    await button('문서').click();
    await s('documents-open');
    await button('문서').click();
    await s('documents-closed');
    await button('사이드바 접기').click();
    await button('문서').hover();
    await s('documents-flyout');
    await p.mouse.move(800, 50);
    await p.waitForTimeout(350);
    await button('내 계정 메뉴').click();
    await s('profile');
    await p.keyboard.press('Escape');
    await button('알림').click();
    await s('notifications');
    await p.keyboard.press('Escape');
    await button('오목이 AI 챗봇').click();
    await s('chat');
    await inspect(p, 'flow-shell-chat', p.locator('[data-tool-panel="chat"]'));
    await button('오목이 프로필 보기').click();
    await s('chat-profile');
    await button('오목이 프로필 닫기').click();
    await button('오목이 대화 닫기').click();
    await s('chat-closed');
    await button('부서·역할 전환 (프리뷰), 현재 서비스팀 직원').click();
    await s('identity');
    await p.keyboard.press('Escape');
    await button('알아보기').click();
    await s('guide');
    await p.keyboard.press('Escape');
  });
  await run('calendar', '/calendar', async (p, s) => {
    await p.getByRole('button', { name: '일정 추가', exact: true }).click();
    await s('create');
    const d = p.getByRole('dialog');
    await inspect(p, 'flow-calendar-create', d);
    await p.getByRole('button', { name: '시작 날짜', exact: true }).click();
    await s('date');
    await p.keyboard.press('Escape');
    await d.getByPlaceholder('일정 제목을 입력하세요').fill('화면 비교 회의');
    await d
      .getByPlaceholder('안건과 준비할 내용을 기록하세요')
      .fill('문서 검토와 다음 일정 확인');
    await d.getByRole('switch').click();
    await s('all-day');
    await d.getByRole('switch').click();
    await d.getByRole('combobox', { name: '반복', exact: true }).click();
    await p.getByRole('option', { name: '매주', exact: true }).click();
    await s('repeat');
    await d.getByRole('button', { name: '저장', exact: true }).click();
    await s('saved');
    await p
      .getByRole('button', { name: /화면 비교 회의/ })
      .first()
      .click();
    await s('detail');
    await p.getByRole('button', { name: '일정 수정', exact: true }).click();
    await s('edit');
    await p.getByRole('button', { name: '취소', exact: true }).click();
    await p.getByRole('button', { name: '캘린더 만들기', exact: true }).click();
    await s('calendar-settings');
    await inspect(p, 'flow-calendar-settings', p.getByRole('dialog'));
    await p.keyboard.press('Escape');
    for (const n of [
      '내 일정',
      '팀 공유 일정',
      '주간 보고',
      '검토 마감',
      '팀 일정',
    ]) {
      await p.getByRole('checkbox', { name: n, exact: true }).click();
      await s(`filter-${n}`);
    }
    await p
      .getByRole('textbox', { name: '일정 검색', exact: true })
      .fill('비교');
    await s('search');
  });
  await run(
    'templates',
    '/departments/service/documents/templates',
    async (p, s) => {
      const cards = p.locator('[data-library-id]');
      for (let i = 0; i < (await cards.count()); i++) {
        await cards.nth(i).click();
        await s(`preview-${i}`);
      }
      await p.getByRole('button', { name: '새 템플릿', exact: true }).click();
      await s('new');
      const d = p.getByRole('dialog', { name: '새 템플릿 만들기' });
      await inspect(p, 'flow-template-composer', d);
      await d.getByRole('textbox', { name: /양식 이름/ }).fill('검증 양식');
      const body = d.getByRole('textbox', { name: '문서 본문', exact: true });
      await body.fill('기존 문서와 같은 구성');
      await body.press('End');
      await body.press('Enter');
      await p.keyboard.type('/');
      await s('slash');
      await p.keyboard.press('Escape');
      await d.getByRole('button', { name: '링크 삽입', exact: true }).click();
      await s('link');
      await p.keyboard.press('Escape');
      await d.getByRole('button', { name: '템플릿 저장', exact: true }).click();
      await s('saved');
    },
  );
  await run('blocks', '/departments/service/documents/blocks', async (p, s) => {
    const cards = p.locator('[data-library-id]');
    for (let i = 0; i < (await cards.count()); i++) {
      await cards.nth(i).click();
      await s(`preview-${i}`);
    }
  });
  await run(
    'lab',
    '/ai-lab',
    async (p, s) => {
      await p.getByRole('switch', { name: '가드레일' }).click();
      await s('guardrail-off');
      await p.getByRole('switch', { name: '가드레일' }).click();
      await p.getByLabel('평가 CSV 첨부').setInputFiles({
        name: 'visual-questions.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('question,answer\n1+1,2\n2+3,5\n'),
      });
      await s('uploaded');
      await p.getByRole('button', { name: '비교하기', exact: true }).click();
      await p
        .getByText('비교가 완료됐어요', { exact: true })
        .waitFor({ timeout: 20000 });
      await s('complete');
      for (let i = 0; i < 3; i++) {
        await p
          .getByRole('button', { name: '자세히 보기', exact: true })
          .nth(i)
          .click();
        await s(`detail-${i}`);
        const d = p.getByRole('dialog');
        await inspect(p, `flow-lab-detail-${i}`, d);
        await p.keyboard.press('Escape');
      }
      await p
        .getByRole('button', { name: '보고서 작성하기', exact: true })
        .click();
      await p.waitForURL('**/documents/**');
      await settle(p);
      await s('report');
      const reportText = await p.locator('[data-lab-report]').innerText();
      for (const name of ['Atlas', 'Nova', 'Lumen'])
        assert.ok(reportText.includes(name));
      assert.equal(await p.getByText('코멘트 0', { exact: true }).count(), 0);
      await p
        .locator('[data-app-main]')
        .evaluate((e) => e.scrollTo(0, e.scrollHeight));
      await s('report-bottom');
    },
    { department: 'lab' },
  );
  await run('writer', '/documents/v8-service-1', async (p, s) => {
    await p.getByRole('button', { name: '수정', exact: true }).click();
    await p
      .locator('.bn-editor[contenteditable=true]')
      .waitFor({ timeout: 30000 });
    await s('editing');
    await inspect(
      p,
      'flow-writer-editing',
      p.locator('[data-document-view=write]'),
    );
    const tabs = p.getByRole('tab');
    for (let i = 0; i < (await tabs.count()); i++) {
      await tabs.nth(i).click();
      await s(`tab-${i}`);
    }
    await p.getByRole('button', { name: '편집 마치기', exact: true }).click();
    await s('read');
  });
  await run(
    'review',
    '/documents/v8-service-2',
    async (p, s) => {
      await p.getByRole('button', { name: '반려', exact: true }).click();
      await s('reject');
      await inspect(p, 'flow-review-reject', p.getByRole('dialog'));
      await p
        .getByRole('textbox', { name: '반려 사유', exact: true })
        .fill('지표 근거를 추가해 주세요.');
      await s('reject-filled');
      await p.getByRole('button', { name: '취소', exact: true }).click();
      await p.getByRole('button', { name: '승인', exact: true }).click();
      await s('approved');
    },
    { role: 'LEAD' },
  );
  await run('account', '/me', async (p, s) => {
    await p
      .getByRole('textbox', { name: '이름', exact: true })
      .fill('이서준 검증');
    await p
      .getByRole('textbox', { name: /^연락 이메일/ })
      .fill('preview@example.com');
    await p
      .getByRole('textbox', { name: '한 줄 소개', exact: true })
      .fill('서비스팀 문서 검토');
    await s('editing');
    await p.getByRole('button', { name: '저장', exact: true }).click();
    await s('saved');
  });
  await run(
    'mobile-menu',
    '/',
    async (p, s) => {
      await p.getByRole('button', { name: '메뉴', exact: true }).click();
      await s('open');
      await inspect(p, 'flow-mobile-menu', p.getByRole('dialog'));
    },
    { width: 390 },
  );
  await run(
    'mobile-calendar',
    '/calendar',
    async (p, s) => {
      await p.getByRole('button', { name: '일정 추가', exact: true }).click();
      await s('create');
      await inspect(p, 'flow-mobile-calendar', p.getByRole('dialog'));
    },
    { width: 390 },
  );
  await run(
    'mobile-template',
    '/departments/service/documents/templates',
    async (p, s) => {
      await p.getByRole('button', { name: '새 템플릿', exact: true }).click();
      await s('create');
      await inspect(p, 'flow-mobile-template', p.getByRole('dialog'));
    },
    { width: 390 },
  );
  await run(
    'employees',
    '/admin/users',
    async (p, s) => {
      await p.getByRole('button', { name: '계정 생성', exact: true }).click();
      await s('create');
      await inspect(p, 'flow-employee-create', p.getByRole('dialog'));
      await p.keyboard.press('Escape');
      await p
        .getByRole('button', { name: /비밀번호 초기화/ })
        .first()
        .click();
      await s('reset');
      await p.keyboard.press('Escape');
    },
    { role: 'ADMIN', department: null },
  );
} finally {
  await browser.close();
}
if (failures.length) process.exitCode = 1;
