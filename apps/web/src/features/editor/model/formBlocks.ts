import type { EditorBlock } from '@/features/editor/components/editorSchema';

// Primitives only: each form owns its composition, columns and writing prompts.
export const h = (content: string): EditorBlock => ({
  type: 'heading',
  props: { level: 2 },
  content,
});
export const p = (content: string): EditorBlock => ({
  type: 'paragraph',
  content,
});
export const quote = (content: string): EditorBlock => ({
  type: 'quote',
  content,
});
export const check = (...items: string[]): EditorBlock[] =>
  items.map((content) => ({
    type: 'checkListItem',
    props: { checked: false },
    content,
  }));
export const bullets = (...items: string[]): EditorBlock[] =>
  items.map((content) => ({ type: 'bulletListItem', content }));
export const steps = (...items: string[]): EditorBlock[] =>
  items.map((content) => ({ type: 'numberedListItem', content }));
export const table = (headers: string[], ...rows: string[][]): EditorBlock => ({
  type: 'table',
  content: {
    type: 'tableContent',
    headerRows: 1,
    rows: [headers, ...rows].map((cells) => ({ cells })),
  },
});
export const panel = (
  tone: 'info' | 'note' | 'warning' | 'success',
  ...children: EditorBlock[]
): EditorBlock => ({ type: 'pbPanel', props: { tone }, children });
export const columns = (
  left: EditorBlock[],
  right: EditorBlock[],
): EditorBlock => ({
  type: 'pbColumns',
  children: [left, right].map((children) => ({ type: 'pbColumn', children })),
});
export const image = (asset: string, caption: string): EditorBlock => ({
  type: 'image',
  props: {
    url: `/images/forms/${asset}.svg`,
    caption: `예시 도식 · ${caption} — 프로젝트 자료로 교체하세요`,
    previewWidth: 720,
  },
});
export const code = (content: string): EditorBlock => ({
  type: 'codeBlock',
  props: { language: 'text' },
  content,
});
