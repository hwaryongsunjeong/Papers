import { z } from 'zod';
import { learningReportDataSchema } from '@papers/schemas';
import { labReportSchema } from '@/features/ai-lab/utils/report';
import { courseReportSchema } from '@/features/course-logs/utils/report';
import type { Doc } from '@/features/documents/utils/document';
// 사용자 결정: 자동 저장과 별개인 업무 상태 네 가지.
export const stages = ['작성', '검토', '확정', '반려'] as const;
const previousStages: Record<string, (typeof stages)[number]> = {
  작성중: '작성',
  작성완료: '작성',
  검토대기: '검토',
  검토중: '검토',
};
export const kindLabels = {
  general: '일반 문서',
  lms_summary: '학습 로그 통합본',
  lms_parent: '학부모용 리포트',
  lab_report: 'AI LAB 보고서',
  // 서비스팀 강의별 분석 보고서(SPEC `lms_course`). 생성 즉시 검토 대기·수정 불가인 정형 문서
  lms_course: '과목 분석 리포트',
};
export const draftSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, '제목을 입력해 주세요.')
    .max(120, '제목은 120자까지 입력해 주세요.'),
  body: z.string(),
});
const documentFields = draftSchema.extend({
  id: z.string(),
  department: z.enum(['service', 'lab']),
  kind: z.enum([
    'general',
    'lms_summary',
    'lms_parent',
    'lab_report',
    'lms_course',
  ]),
  status: z.preprocess(
    (value) =>
      typeof value === 'string' ? (previousStages[value] ?? value) : value,
    z.enum(stages),
  ),
  author: z.string(),
  updatedAt: z.string(),
  reason: z.string().default(''),
  comments: z
    .array(
      z.object({
        id: z.string(),
        author: z.string(),
        role: z.string(),
        text: z.string(),
        createdAt: z.string().optional(),
        updatedAt: z.string().optional(),
        replyTo: z.string().optional(),
        kind: z.literal('rejection').optional(),
      }),
    )
    .optional(),
  priority: z.string().optional(),
  reviewer: z.string().optional(),
  cc: z.array(z.string()).optional(),
  templateId: z.string().optional(),
  labReport: labReportSchema.optional(),
  courseReport: courseReportSchema.optional(),
  // 학습 로그 통합본(lms_summary)·학부모용(lms_parent) 데이터. 서버 문서 report_data와 같은 모양이며
  // 생성 즉시 검토 대기·수정 불가. 예전 모양으로 저장된 프리뷰 문서는 버리지 않고 데이터만 비운다(제목·본문으로 보임)
  learningReport: learningReportDataSchema.optional().catch(undefined),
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
/** Preserve existing preview documents, including a rejection previously stored as draft + reason. */
export const departmentDocumentSchema = z.preprocess((value) => {
  if (
    value &&
    typeof value === 'object' &&
    'status' in value &&
    value.status === '작성중' &&
    'reason' in value &&
    typeof value.reason === 'string' &&
    value.reason.trim()
  )
    return { ...value, status: '반려' };
  return value;
}, documentFields);
export type DepartmentDocument = z.infer<typeof departmentDocumentSchema>;
export type Stage = (typeof stages)[number];
