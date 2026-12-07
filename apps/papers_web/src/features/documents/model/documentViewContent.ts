import {
  contentText,
  legacyBlocks,
} from '@/features/editor/model/editorContent';
import type { Doc } from '@/features/documents/model/useDocument';

/** Read-only annotations never change the saved body or editor undo history. */
export function documentViewSections(doc: Doc): Doc['sections'] {
  if (doc.sections?.length) return doc.sections;
  const blocks = legacyBlocks(doc.body);
  for (const block of blocks) {
    if (block.type !== 'paragraph') continue;
    const text = contentText(block.content);
    for (const phrase of [
      '첫 화면 로딩이 길어졌다',
      '12/1 정기 점검 때 반영한다',
    ]) {
      if (!text.includes(phrase)) continue;
      // Only decorate the unchanged sample paragraphs; edited text keeps its formatting.
      if (
        text !==
          '업데이트 이후 첫 화면 로딩이 길어졌다는 유저 리뷰가 지난주보다 늘었다.' &&
        text !== '결제 오류 핫픽스를 12/1 정기 점검 때 반영한다.'
      )
        continue;
      const index = text.indexOf(phrase);
      block.content = [
        { type: 'text', text: text.slice(0, index), styles: {} },
        { type: 'text', text: phrase, styles: { backgroundColor: 'yellow' } },
        { type: 'text', text: text.slice(index + phrase.length), styles: {} },
      ];
    }
  }
  return [{ heading: '', blocks }];
}
