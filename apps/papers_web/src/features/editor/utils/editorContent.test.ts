import { expect, it } from 'vitest';
import {
  blocksToBody,
  contentText,
  legacyBlocks,
  templateDocument,
  blockContent,
} from '@/features/editor/utils/editorContent';
import { createDocument } from '@/features/documents/__fixtures__/createDocument';

it('설명 다음에 독립된 표의 첫 줄을 제목으로 분리하지 않고 헤더 행으로 보존한다', () => {
  const body =
    '2. 개선 결과\n측정 결과를 정리했어요.\n\n측정 항목 | 개선 전 | 개선 후\n첫 화면 진입 | 4.1초 | 2.6초\n스테이지 로딩 | 3.2초 | 2.4초';
  const blocks = legacyBlocks(body);
  expect(blocks.map((block) => block.type)).toEqual([
    'heading',
    'paragraph',
    'table',
  ]);
  const table = blocks.at(-1)!;
  if (table.type !== 'table' || !table.content)
    throw new Error('표가 필요해요');
  expect(table.content.rows).toHaveLength(3);
  expect(table.content.rows[0].cells.map(contentText)).toEqual([
    '측정 항목',
    '개선 전',
    '개선 후',
  ]);
  expect(blocksToBody(blocks)).toContain('측정 항목 | 개선 전 | 개선 후');
});

it('기존 본문의 태그 모양 문자열과 주석을 텍스트 노드로 보존한다', () => {
  const body =
    '1. 배포 기록\n<build-id> v1 <draft>\n<!-- 검토 중 -->\n\n일반 & 문자와 **강조**';
  const blocks = legacyBlocks(body);
  const text = blocksToBody(blocks);
  for (const literal of [
    '<build-id>',
    '<draft>',
    '<!-- 검토 중 -->',
    '일반 & 문자와',
  ])
    expect(text).toContain(literal);
  expect(blocks[0].type).toBe('heading');
  expect(contentText(blocks.at(-1)?.content)).toBe('일반 & 문자와 강조');
});

it('중첩 패널과 2단 레이아웃의 본문을 검색용 텍스트에도 보존한다', () => {
  const panel = blockContent('정보 패널');
  expect(panel[0].type).toBe('pbPanel');
  expect(blocksToBody(panel)).toContain('이번 주 배포는');
  const columns = blockContent('2단 레이아웃');
  expect(columns[0].type).toBe('pbColumns');
  expect(columns[0].children?.length).toBe(2);
  expect(blocksToBody(columns)).toContain('문제 상황');
  expect(blocksToBody(columns)).toContain('개선 결과');
  expect(blocksToBody([{ type: 'pbStatus', props: { value: '완료' } }])).toBe(
    '완료',
  );
});

it('기존 표의 텍스트와 빈 셀을 보존한다', () => {
  const blocks = legacyBlocks(
    '2. 결과\n항목 | 상태\n<build-id> | <!-- 검토 -->\n두 번째 |',
  );
  expect(blocks[1].type).toBe('table');
  expect(blocksToBody(blocks)).toContain('<build-id> | <!-- 검토 -->');
});

it('블록 시작 문서의 텍스트와 섹션은 같은 내용이다', () => {
  for (const block of ['체크리스트', '표', '펼치기']) {
    const doc = createDocument('demo', 'new', { block });
    expect(doc.body).toBe(
      blocksToBody(doc.sections!.flatMap((section) => section.blocks)),
    );
    expect(doc.body).not.toContain('이번 주 요약');
  }
});

it('확정 문서는 ID에 연결된 본문으로 열린다', () => {
  const doc = createDocument('block-puzzle', '서버 점검 결과 보고');
  expect(doc.status).toBe('확정');
  expect(doc.body).toContain('점검 이후 로딩 시간');
  expect(doc.body).not.toContain('이번 주 요약');
});

it.each([
  '총액 = 3 * 7 * 8',
  '부피 = 가로 * 세로 * 높이',
  '총액 = 3*7*8',
  '부피 = 가로*세로*높이',
  '주석 기호 * 는 그대로',
  '*',
  '**',
  '***',
  '별표 * 두 개 * 사이 공백',
  '미완성 **강조',
  String.raw`이스케이프 \*강조\*`,
])('기존 수식과 단독 별표를 그대로 보존한다 — %s', (text) => {
  expect(blocksToBody(legacyBlocks(text))).toBe(text);
});

it('공백 경계의 강조 구분자만 스타일로 변환한다', () => {
  const [block] = legacyBlocks('**굵게** 그리고 *기울임*');
  expect(block.content).toContainEqual({
    type: 'text',
    text: '굵게',
    styles: { bold: true },
  });
  expect(block.content).toContainEqual({
    type: 'text',
    text: '기울임',
    styles: { italic: true },
  });
});

it('목록과 인용의 블록 유형을 보존한다', () => {
  const blocks = legacyBlocks('- 첫 번째\n- 두 번째\n> 인용 내용');
  expect(blocks.map((block) => block.type)).toEqual([
    'bulletListItem',
    'bulletListItem',
    'quote',
  ]);
  expect(blocksToBody(blocks)).toContain('인용 내용');
});

it('템플릿 적용 데이터에는 새 본문과 전체 섹션을 함께 담는다', () => {
  const content = templateDocument('성과 보고');
  expect(content.sections.map((section) => section.heading)).toEqual([
    '성과 스코어카드',
    '다음 목표',
  ]);
  expect(
    content.sections.flatMap((s) => s.blocks).some((b) => b.type === 'table'),
  ).toBe(true);
  expect(content.body).toBe(
    blocksToBody(content.sections.flatMap((section) => section.blocks)),
  );
  const draft = createDocument('demo', 'new', {
    template: 'performance-report',
  });
  expect(draft.title).toBe('성과 보고');
  expect(draft.sections).toEqual(content.sections);
});
