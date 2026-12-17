import { z } from 'zod';
import { lmsIdSchema } from '../../lms/v1/catalog';
import {
  learningDashboardResponseSchema,
  learningPeriodKindSchema,
} from './learning';

const filters = {
  request_id: z.uuid(),
  period: learningPeriodKindSchema.default('d30'),
};
export const generateLearningReportRequestSchema = z.discriminatedUnion(
  'kind',
  [
    z.strictObject({
      ...filters,
      kind: z.literal('lms_summary'),
      user_id: lmsIdSchema.optional(),
    }),
    z.strictObject({
      ...filters,
      kind: z.literal('lms_parent'),
      user_id: lmsIdSchema,
    }),
  ],
);
export const generateLearningReportResponseSchema = z.strictObject({
  document_id: z.uuid(),
  kind: z.enum(['lms_summary', 'lms_parent']),
  status: z.literal('confirmed'),
  version: z.literal(1),
});
const dashboard = learningDashboardResponseSchema.shape;
const learner = dashboard.learners.element.omit({ consent_granted: true });
export const learningReportQuizSchema = z.strictObject({
  title: z.string().min(1).max(200),
  track_title: z.string().min(1).max(200),
  submitted_at: z.iso.datetime(),
  score: z.number().int().min(0).max(100).nullable(),
});
const common = {
  period: dashboard.period,
  refreshed_at: z.iso.datetime(),
  generated_at: z.iso.datetime(),
};
export const learningReportDataSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('lms_summary'),
    version: z.literal(1),
    data: z.strictObject({
      ...common,
      totals: dashboard.totals,
      learners: z.array(learner),
      tracks: dashboard.tracks,
    }),
  }),
  z.strictObject({
    kind: z.literal('lms_parent'),
    version: z.literal(1),
    data: z.strictObject({
      ...common,
      learner,
      quizzes: z.array(learningReportQuizSchema),
      narrative: z.string().min(1).max(500),
    }),
  }),
]);
export type GenerateLearningReportRequest = z.infer<
  typeof generateLearningReportRequestSchema
>;
export type LearningReportData = z.infer<typeof learningReportDataSchema>;
