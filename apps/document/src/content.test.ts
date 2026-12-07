import { expect, it } from 'vitest';
import { content, plainText } from './content.js';
const doc = (blocks: unknown[]) => ({ schemaVersion: 1, blocks });
it('표와 인라인 수식의 텍스트를 손실 없이 보존한다', () => {
  const value = content(
    doc([
      {
        type: 'paragraph',
        content: [{ type: 'text', text: '3 * 7 * 8 <draft>', styles: {} }],
      },
      {
        type: 'table',
        content: {
          rows: [{ cells: ['목표', '실적'] }, { cells: ['10', '12'] }],
        },
      },
    ]),
  );
  expect(plainText(value)).toContain('3 * 7 * 8 <draft>');
  expect(plainText(value)).toContain('목표 | 실적');
});
it.each([
  'javascript:alert(1)',
  'data:text/html,<script>',
  '//evil.test/x',
  'https://example.test/a\nb',
])('위험 URL을 거부한다: %s', (url) => {
  expect(() => content(doc([{ type: 'image', props: { url } }]))).toThrow();
});
it('허용된 이미지와 2단 구조는 보존하고 잘못된 열 구성은 거부한다', () => {
  expect(
    content(
      doc([{ type: 'image', props: { url: '/images/forms/game-loop.svg' } }]),
    ).blocks,
  ).toHaveLength(1);
  expect(() =>
    content(doc([{ type: 'pbColumns', children: [{ type: 'paragraph' }] }])),
  ).toThrow();
});
it('HTML 주입 속성과 알려지지 않은 블록을 거부한다', () => {
  expect(() =>
    content(doc([{ type: 'paragraph', props: { innerHTML: '<b>bad</b>' } }])),
  ).toThrow();
  expect(() => content(doc([{ type: 'unknown' }]))).toThrow();
});
