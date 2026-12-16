import { z } from 'zod';
import { lmsIdSchema } from '../../lms/v1/catalog';
import { lmsDeviceSchema } from '../../lms/v1/learning';

const count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const percent = z.number().min(0).max(100);
const instant = z.iso.datetime();
export const learningPeriodKindSchema = z.enum(['d7', 'd30', 'term']);
export const learningDashboardQuerySchema = z.strictObject({
  period: learningPeriodKindSchema.default('d30'),
  user_id: lmsIdSchema.optional(),
});
export const learningLogEventNameSchema = z.enum([
  'course_start',
  'video_start',
  'video_pause',
  'video_resume',
  'video_seek',
  'video_rate_change',
  'video_heartbeat',
  'video_complete',
  'video_replay',
  'progress_update',
  'quiz_start',
  'quiz_submit',
  'quiz_retry',
]);
export const learningLogsQuerySchema = z
  .strictObject({
    from: instant,
    to: instant,
    user_id: lmsIdSchema.optional(),
    track_id: lmsIdSchema.optional(),
    event_name: learningLogEventNameSchema.optional(),
    cursor: z.string().min(1).max(2000).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .refine((v) => Date.parse(v.from) < Date.parse(v.to), {
    path: ['to'],
    message: 'to must be later than from (exclusive upper bound)',
  });
export const learningLogRecordSchema = z.strictObject({
  log_id: z.uuid(),
  event_time: instant,
  user_id: lmsIdSchema,
  content_id: lmsIdSchema,
  event_name: learningLogEventNameSchema,
  progress_status: percent.int(),
  score: percent.int().nullable(),
  schema_version: z.literal('1.0'),
  batch_id: z.string().max(20).nullable(),
  device_os: lmsDeviceSchema,
  content_type: z.enum(['track', 'video', 'quiz']),
  track_id: lmsIdSchema,
});
export const learningLogsResponseSchema = z.strictObject({
  items: z.array(learningLogRecordSchema).max(100),
  next_cursor: z.string().nullable(),
});
export const learningDashboardResponseSchema = z.strictObject({
  period: z.strictObject({
    kind: learningPeriodKindSchema,
    from: instant,
    to: instant,
  }),
  refreshed_at: instant,
  totals: z.strictObject({
    logs: count,
    learners: count,
    video_views: count,
    quiz_attempts: count,
  }),
  learners: z.array(
    z.strictObject({
      user_id: lmsIdSchema,
      name: z.string().min(1).max(100),
      consent_granted: z.boolean(),
      events: count,
      video_views: count,
      quiz_attempts: count,
      average_score: percent.nullable(),
      progress: z.array(
        z.strictObject({
          track_id: lmsIdSchema,
          title: z.string().min(1).max(200),
          progress: percent.int(),
          completed: z.boolean(),
        }),
      ),
    }),
  ),
  tracks: z.array(
    z.strictObject({
      track_id: lmsIdSchema,
      title: z.string().min(1).max(200),
      learners: count,
      completed: count,
      average_progress: percent,
    }),
  ),
  last_event_at: instant.nullable(),
});
export type LearningDashboardQuery = z.infer<
  typeof learningDashboardQuerySchema
>;
export type LearningLogsQuery = z.infer<typeof learningLogsQuerySchema>;
export type LearningDashboardResponse = z.infer<
  typeof learningDashboardResponseSchema
>;
export type LearningLogRecord = z.infer<typeof learningLogRecordSchema>;
