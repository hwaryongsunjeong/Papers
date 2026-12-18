import { expect, it } from 'vitest';
import { csvCell, exportHtml, parseSnapshot } from './render.js';
const snapshot = () => ({
  version: 1,
  document_id: '10000000-0000-4000-8000-000000000001',
  source_version: 1,
  kind: 'general',
  title: '<script>title</script>',
  body: {
    version: 1,
    sections: [
      {
        heading: '',
        blocks: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: '<img src="http://169.254.169.254/">',
                styles: {},
              },
            ],
          },
          {
            type: 'image',
            props: {
              url: 'https://private.invalid/a.png',
              caption: '첨부 설명',
            },
          },
          {
            type: 'table',
            content: {
              type: 'tableContent',
              rows: [{ cells: ['한글', '95'] }],
            },
          },
        ],
      },
    ],
  },
  report_data: null,
});
it('renders escaped text and tables without remote resources, scripts or active links', () => {
  const html = exportHtml(parseSnapshot(snapshot()));
  expect(html).toContain('&lt;script&gt;title');
  expect(html).toContain('<td>한글</td>');
  expect(html).toContain('첨부 설명');
  expect(html).not.toContain('https://private.invalid');
  expect(html).not.toMatch(/<script|<img|<iframe|<a\s/);
  expect(html).toContain("default-src 'none'");
});
it('quotes delimiters/newlines and neutralizes leading spreadsheet formulas including whitespace', () => {
  for (const value of ['=1+1', ' +SUM(A1)', '\t@A', '\r-1', '\nhello'])
    expect(csvCell(value)).toMatch(/^"'/);
  expect(csvCell('가,"나"\n다')).toBe('"가,""나""\n다"');
  expect(csvCell(null)).toBe('""');
  expect(csvCell(0)).toBe('"0"');
});
it('rejects malformed snapshot versions and unsafe block envelopes', () => {
  expect(() => parseSnapshot({ ...snapshot(), version: 2 })).toThrow();
  const bad = snapshot();
  bad.body.sections[0].blocks[0].type = 'script';
  expect(() => parseSnapshot(bad)).toThrow();
});
it('preserves section titles, nested lists and numbering resets in PDF input', () => {
  const html = exportHtml(
    parseSnapshot({
      ...snapshot(),
      body: {
        version: 1,
        sections: [
          {
            heading: '<검토>',
            blocks: [
              {
                type: 'numberedListItem',
                content: '하나',
                children: [{ type: 'bulletListItem', content: '근거' }],
              },
              { type: 'numberedListItem', content: '둘' },
            ],
          },
          {
            heading: '다음',
            blocks: [{ type: 'numberedListItem', content: '다시' }],
          },
        ],
      },
    }),
  );
  expect(html).toContain(
    '<h2>&lt;검토&gt;</h2><ol><li>하나<ul><li>근거</li></ul></li><li>둘</li></ol><h2>다음</h2><ol><li>다시</li></ol>',
  );
});
