import { describe, expect, it } from 'vitest';
import {
  uploadReportBlocks,
  uploadReportSchema,
  extractDocumentFile,
  documentFileLimit,
} from './import';
const file = (text: string, filename = '수업.md') => ({
  filename,
  content_base64: btoa(
    Array.from(new TextEncoder().encode(text), (n) =>
      String.fromCharCode(n),
    ).join(''),
  ),
});
describe('일반 문서 텍스트 가져오기', () => {
  it('UTF-8 BOM과 줄바꿈을 정리하고 지원하는 Markdown 블록만 변환한다', () => {
    const input = file('\uFEFF# 수업\r\n- 복습\r\n\r\n<b>문자</b>\r\n');
    expect(extractDocumentFile(input).body).toEqual([
      { type: 'heading', props: { level: 1 }, content: '수업' },
      { type: 'bulletListItem', content: '복습' },
      { type: 'paragraph', content: '' },
      { type: 'paragraph', content: '<b>문자</b>' },
    ]);
    expect(
      extractDocumentFile({ ...input, filename: '한글.TXT' }).body[0],
    ).toEqual({ type: 'paragraph', content: '# 수업' });
  });
  it('빈 파일, 경로, 이진 데이터, 잘못된 UTF-8, 크기와 줄 수 초과를 거절한다', () => {
    for (const input of [
      file(''),
      file('   '),
      file('a', '../a.txt'),
      file('a', 'a.pdf'),
      file('a\0b'),
      file('가\n'.repeat(2001)),
      file('a'.repeat(documentFileLimit + 1)),
      { filename: 'a.txt', content_base64: '/w==' },
      { filename: 'a.txt', content_base64: '?' },
    ])
      expect(() => extractDocumentFile(input)).toThrow();
  });
});
describe('업로드 보고서 초안', () => {
  it('수정한 요약과 출처·인용을 편집 가능한 일반 블록으로 저장한다', () => {
    const blocks = uploadReportBlocks('회의.md', {
      summary: '수정한 요약',
      findings: [{ detail: '과제 기한 연장', quote: '마감은 금요일' }],
    });
    expect(blocks.map((b) => b.type)).toEqual([
      'paragraph',
      'heading',
      'paragraph',
      'heading',
      'bulletListItem',
      'quote',
    ]);
    expect(blocks.map((b) => b.content)).toEqual([
      '출처 파일 · 회의.md',
      '핵심 요약',
      '수정한 요약',
      '주요 내용',
      '과제 기한 연장',
      '마감은 금요일',
    ]);
  });
  it('빈 요약, 근거 누락, 임의 필드와 HTML을 거부한다', () => {
    const valid = {
      summary: '보고',
      findings: [{ detail: '일정', quote: '금요일' }],
    };
    for (const diff of [
      { summary: ' ' },
      { findings: [] },
      { findings: [{ detail: '일정' }] },
      { status: 'confirmed' },
      { summary: '<img>' },
    ])
      expect(uploadReportSchema.safeParse({ ...valid, ...diff }).success).toBe(
        false,
      );
  });
});
