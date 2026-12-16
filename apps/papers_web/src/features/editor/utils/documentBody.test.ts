import { expect, it } from 'vitest';
import { editorDocumentBody } from './documentBody';
it('normalizes optional table properties while preserving block validation', () => {
  expect(
    editorDocumentBody([
      {
        type: 'table',
        content: {
          type: 'tableContent',
          columnWidths: [undefined, 120],
          rows: [],
        },
      },
    ]),
  ).toEqual([
    {
      type: 'table',
      content: { type: 'tableContent', columnWidths: [null, 120], rows: [] },
    },
  ]);
  expect(() => editorDocumentBody([{ type: 'script' }])).toThrow();
});
