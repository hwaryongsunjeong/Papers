import { z } from 'zod';
import type { Doc } from '@/features/documents/utils/document';
export const stages = [
  '작성중',
  '작성완료',
  '검토대기',
  '검토중',
  '확정',
] as const;
export const kindLabels = {
  general: '일반 문서',
  lms_summary: '학습 로그 통합본',
  lms_parent: '학부모용 리포트',
  lab_report: 'AI LAB 보고서',
};
export const draftSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, '제목을 입력해 주세요.')
    .max(120, '제목은 120자까지 입력해 주세요.'),
  body: z.string(),
});
export const departmentDocumentSchema = draftSchema.extend({
  id: z.string(),
  department: z.enum(['service', 'lab']),
  kind: z.enum(['general', 'lms_summary', 'lms_parent', 'lab_report']),
  status: z.enum(stages),
  author: z.string(),
  updatedAt: z.string(),
  reason: z.string().default(''),
  // BlockNote owns individual block validation; preview persistence validates the envelope.
  sections: z
    .custom<Doc['sections']>(
      (v) =>
        v === undefined ||
        (Array.isArray(v) &&
          v.every(
            (s) => typeof s?.heading === 'string' && Array.isArray(s?.blocks),
          )),
    )
    .optional(),
});
export type DepartmentDocument = z.infer<typeof departmentDocumentSchema>;
export type Stage = (typeof stages)[number];
