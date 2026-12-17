import { z } from 'zod';
import { departmentKeySchema } from '../../identity/v2/auth';

export const documentKindSchema = z.enum([
  'general',
  'lms_summary',
  'lms_parent',
  'lms_course',
  'lab_report',
]);
export const documentStatusSchema = z.enum([
  'draft',
  'review',
  'confirmed',
  'rejected',
]);
export const documentPrioritySchema = z.enum(['high', 'normal', 'low']);
export const documentActionSchema = z.enum([
  'request_review',
  'approve',
  'reject',
]);
export const documentUserRefSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(40),
});
export type DocumentBlock = { type: string; [key: string]: unknown };
const blockTypes = new Set([
  'paragraph',
  'heading',
  'bulletListItem',
  'numberedListItem',
  'checkListItem',
  'toggleListItem',
  'quote',
  'codeBlock',
  'table',
  'image',
  'video',
  'audio',
  'file',
  'divider',
  'pbPanel',
  'pbColumns',
  'pbColumn',
  'pbDecision',
  'pbStatus',
  'educationMetric',
]);
// Validate complexity before recursive JSON parsing; reject executable content at the shared boundary.
export const documentBodySchema = z
  .custom<DocumentBlock[]>((value) => Array.isArray(value))
  .superRefine((value, context) => {
    const invalid = (message: string) =>
      context.addIssue({ code: 'custom', message });
    if (!Array.isArray(value)) return;
    if (value.length > 2000) {
      invalid('블록은 2000개까지 저장할 수 있습니다.');
      return;
    }
    const stack: { value: unknown; depth: number; block: boolean }[] =
      value.map((value) => ({ value, depth: 0, block: true }));
    let nodes = 0;
    while (stack.length) {
      const { value, depth, block } = stack.pop()!;
      if (++nodes > 25000 || depth > 20) {
        invalid('본문 구조가 너무 복잡합니다.');
        return;
      }
      if (
        block &&
        (!value ||
          typeof value !== 'object' ||
          Array.isArray(value) ||
          !blockTypes.has(String((value as DocumentBlock).type)))
      ) {
        invalid('지원하지 않는 블록입니다.');
        return;
      }
      if (
        value === null ||
        ['string', 'boolean'].includes(typeof value) ||
        (typeof value === 'number' && Number.isFinite(value))
      )
        continue;
      if (Array.isArray(value)) {
        stack.push(
          ...value.map((value) => ({ value, depth: depth + 1, block: false })),
        );
        continue;
      }
      if (!value || typeof value !== 'object') {
        invalid('JSON 본문만 사용할 수 있습니다.');
        return;
      }
      for (const [key, child] of Object.entries(value)) {
        if (
          [
            '__proto__',
            'constructor',
            'prototype',
            'html',
            'innerHTML',
          ].includes(key)
        ) {
          invalid('지원하지 않는 본문 속성입니다.');
          return;
        }
        if (['url', 'href', 'src'].includes(key) && child !== '') {
          if (typeof child !== 'string') {
            invalid('링크가 올바르지 않습니다.');
            return;
          }
          if (!/^\/images\/forms\/[a-z-]+\.svg$/.test(child)) {
            try {
              if (
                !/^https?:\/\//i.test(child) ||
                /\s/.test(child) ||
                [...child].some((char) => char.charCodeAt(0) < 32)
              )
                throw new Error();
              new URL(child);
            } catch {
              invalid('HTTP 또는 HTTPS 링크만 사용할 수 있습니다.');
              return;
            }
          }
        }
        if (block && key === 'children') {
          if (!Array.isArray(child)) {
            invalid('하위 블록이 올바르지 않습니다.');
            return;
          }
          stack.push(
            ...child.map((value) => ({ value, depth: depth + 1, block: true })),
          );
        } else stack.push({ value: child, depth: depth + 1, block: false });
      }
      if (block && (value as DocumentBlock).type === 'pbColumns') {
        const children = (value as DocumentBlock).children;
        if (
          !Array.isArray(children) ||
          children.length !== 2 ||
          children.some((item) => item?.type !== 'pbColumn')
        ) {
          invalid('2단 구성에는 두 개의 열이 필요합니다.');
          return;
        }
      }
    }
    if (new TextEncoder().encode(JSON.stringify(value)).length > 800000)
      invalid('문서 본문이 너무 큽니다.');
  });
const title = z.string().trim().min(1, '제목을 입력해 주세요.').max(120);
const ccIds = z
  .array(z.uuid())
  .max(100)
  .refine(
    (ids) => new Set(ids).size === ids.length,
    '참조자가 중복되었습니다.',
  );
export const createDocumentRequestSchema = z.strictObject({
  title,
  body: documentBodySchema.optional(),
  template_id: z
    .string()
    .regex(/^[1-9][0-9]{0,19}$/)
    .nullable()
    .optional(),
  priority: documentPrioritySchema.nullable().optional(),
  reviewer_id: z.uuid().nullable().optional(),
  cc_ids: ccIds.optional(),
});
export const updateDocumentRequestSchema = createDocumentRequestSchema
  .omit({ template_id: true })
  .partial()
  .extend({ version: z.number().int().positive() })
  .refine(
    (input) => Object.keys(input).some((key) => key !== 'version'),
    '수정할 값을 입력해 주세요.',
  );
export const documentSummarySchema = z.object({
  id: z.uuid(),
  department_key: departmentKeySchema,
  kind: documentKindSchema,
  status: documentStatusSchema,
  title,
  priority: documentPrioritySchema.nullable(),
  author: documentUserRefSchema,
  reviewer: documentUserRefSchema.nullable(),
  updated_at: z.iso.datetime(),
  starred: z.boolean(),
  editable: z.boolean(),
  actions: z.array(documentActionSchema),
});
export const documentSchema = documentSummarySchema.extend({
  body: documentBodySchema.nullable(),
  report_data: z
    .object({
      kind: documentKindSchema.exclude(['general']),
      version: z.literal(1),
      data: z.record(z.string(), z.json()),
    })
    .nullable(),
  cc: z.array(documentUserRefSchema),
  template_id: z.string().nullable(),
  created_at: z.iso.datetime(),
  confirmed_by: documentUserRefSchema.nullable(),
  confirmed_at: z.iso.datetime().nullable(),
  rejection_reason: z.string().nullable(),
  version: z.number().int().positive(),
});
export const documentsQuerySchema = z.strictObject({
  department_key: departmentKeySchema.optional(),
  status: z.preprocess(
    (value) => (typeof value === 'string' ? value.split(',') : value),
    z.array(documentStatusSchema).max(4).optional(),
  ),
  kind: documentKindSchema.optional(),
  author_id: z.uuid().optional(),
  reviewer_id: z.uuid().optional(),
  starred: z.literal('true').optional(),
  q: z.string().trim().max(200).optional(),
  sort: z
    .enum(['updated_at:desc', 'title:asc', 'priority:desc'])
    .default('updated_at:desc'),
  cursor: z.string().max(2000).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const documentsResponseSchema = z.object({
  items: z.array(documentSummarySchema),
  next_cursor: z.string().nullable(),
});
export type CreateDocumentRequest = z.infer<typeof createDocumentRequestSchema>;
export type UpdateDocumentRequest = z.infer<typeof updateDocumentRequestSchema>;
export type DocumentsQuery = z.infer<typeof documentsQuerySchema>;
export type DocumentSummary = z.infer<typeof documentSummarySchema>;
export type DocumentDetail = z.infer<typeof documentSchema>;

export const documentTransitionRequestSchema = z.strictObject({
  version: z.number().int().positive(),
});
export const rejectDocumentRequestSchema =
  documentTransitionRequestSchema.extend({
    reason: z.string().trim().min(1, '반려 사유를 입력해 주세요.').max(2000),
  });
export type DocumentTransitionRequest = z.infer<
  typeof documentTransitionRequestSchema
>;
export type RejectDocumentRequest = z.infer<typeof rejectDocumentRequestSchema>;
