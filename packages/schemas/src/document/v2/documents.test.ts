import { expect, it } from 'vitest';
import {
  createDocumentRequestSchema,
  updateDocumentRequestSchema,
  documentBodySchema,
  documentsQuerySchema,
  documentTransitionRequestSchema,
  rejectDocumentRequestSchema,
} from './documents';
it('rejects ownership/status injection and keeps explicit nullable patches', () => {
  expect(
    createDocumentRequestSchema.parse({ title: ' 문서 ', body: [] }),
  ).toEqual({ title: '문서', body: [] });
  for (const field of ['author_id', 'department_key', 'kind', 'status'])
    expect(
      createDocumentRequestSchema.safeParse({
        title: '문서',
        [field]: 'forged',
      }).success,
    ).toBe(false);
  expect(
    updateDocumentRequestSchema.parse({
      priority: null,
      reviewer_id: null,
      version: 1,
    }),
  ).toEqual({ priority: null, reviewer_id: null, version: 1 });
  expect(updateDocumentRequestSchema.safeParse({ version: 1 }).success).toBe(
    false,
  );
  expect(updateDocumentRequestSchema.safeParse({ title: '변경' }).success).toBe(
    false,
  );
});
it('bounds queries and supports repeated/comma statuses', () => {
  expect(
    documentsQuerySchema.parse({ status: 'draft,rejected' }).status,
  ).toEqual(['draft', 'rejected']);
  expect(documentsQuerySchema.safeParse({ limit: 101 }).success).toBe(false);
});
it('preserves nested blocks and rejects unsafe links, HTML and excessive depth', () => {
  const blocks = [
    {
      type: 'heading',
      content: '제목',
      children: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: '본문', styles: { bold: true } }],
        },
      ],
    },
  ];
  expect(documentBodySchema.parse(blocks)).toEqual(blocks);
  expect(
    documentBodySchema.safeParse([
      { type: 'image', props: { url: 'javascript:alert(1)' } },
    ]).success,
  ).toBe(false);
  expect(
    documentBodySchema.safeParse([{ type: 'paragraph', html: '<script>' }])
      .success,
  ).toBe(false);
  let deep: unknown = { type: 'paragraph' };
  for (let i = 0; i < 30; i++) deep = { type: 'paragraph', children: [deep] };
  expect(documentBodySchema.safeParse([deep]).success).toBe(false);
});

it('requires a version for transitions and a trimmed bounded rejection reason', () => {
  expect(documentTransitionRequestSchema.safeParse({}).success).toBe(false);
  expect(
    documentTransitionRequestSchema.safeParse({ version: 0 }).success,
  ).toBe(false);
  expect(
    documentTransitionRequestSchema.safeParse({
      version: 1,
      status: 'confirmed',
    }).success,
  ).toBe(false);
  for (const reason of ['', '  ', 'a'.repeat(2001)])
    expect(
      rejectDocumentRequestSchema.safeParse({ version: 1, reason }).success,
    ).toBe(false);
  expect(
    rejectDocumentRequestSchema.parse({ version: 1, reason: ' 보완 필요 ' }),
  ).toEqual({ version: 1, reason: '보완 필요' });
});
