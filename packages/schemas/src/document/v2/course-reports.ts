import { z } from 'zod';
import { lmsIdSchema } from '../../lms/v1/catalog';
import { learningPeriodKindSchema } from './learning';
import { courseAnalyticsSchema } from './course-analytics';
export const courseReportDraftRequestSchema = z.strictObject({
  track_id: lmsIdSchema,
  period: learningPeriodKindSchema.default('d30'),
});
export type CourseReportDraftRequest = z.infer<
  typeof courseReportDraftRequestSchema
>;
export const courseReportEvidenceSchema = z.strictObject({
  id: z.string().min(1).max(100),
  text: z.string().min(1).max(1000),
});
export const courseReportSentencesSchema = z.strictObject({
  insights: z
    .array(
      z.strictObject({
        evidence_id: z.string().min(1).max(100),
        hypothesis: z.string().min(1).max(500),
        suggestion: z.string().min(1).max(500),
      }),
    )
    .max(12),
});
export const courseReportDataSchema = z.strictObject({
  kind: z.literal('lms_course'),
  version: z.literal(1),
  data: z.strictObject({
    generated_at: z.iso.datetime(),
    text_source: z.enum(['model', 'template']),
    analytics: courseAnalyticsSchema,
    evidence: z.array(courseReportEvidenceSchema).max(12),
    insights: courseReportSentencesSchema.shape.insights,
    improvements: z
      .array(
        z.strictObject({
          id: z.uuid(),
          content_id: lmsIdSchema.nullable(),
          action: z.string().max(2000),
          action_date: z.iso.date(),
          status: z.enum(['planned', 'completed']),
        }),
      )
      .max(1000),
  }),
});
export type CourseReportData = z.infer<typeof courseReportDataSchema>;
export const courseReportDraftSchema = z.strictObject({
  draft_id: z.uuid(),
  title: z.string().min(1).max(120),
  report_data: courseReportDataSchema,
  generator_model: z.string().max(50).nullable(),
  sentence_generated_at: z.iso.datetime(),
  expires_at: z.iso.datetime(),
});

export const courseReportJobSchema = z
  .discriminatedUnion('status', [
    z.strictObject({
      job_id: z.uuid(),
      status: z.enum(['queued', 'running']),
    }),
    z.strictObject({
      job_id: z.uuid(),
      status: z.literal('ready'),
      draft: courseReportDraftSchema,
    }),
    z.strictObject({
      job_id: z.uuid(),
      status: z.literal('failed'),
      error_code: z.enum(['REPORT_TOO_LARGE', 'GENERATION_FAILED']),
    }),
    z.strictObject({
      job_id: z.uuid(),
      status: z.literal('confirmed'),
      document_id: z.uuid(),
    }),
  ])
  .refine(
    (job) => job.status !== 'ready' || job.job_id === job.draft.draft_id,
    'Draft does not belong to this job',
  );
export type CourseReportJob = z.infer<typeof courseReportJobSchema>;
// PUT also accepts the original completed preview during a rolling upgrade.
export const courseReportOpenResponseSchema = z.union([
  courseReportDraftSchema,
  courseReportJobSchema,
]);
