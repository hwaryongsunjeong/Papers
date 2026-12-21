import { z } from 'zod';
import { lmsReviewEventSchema } from './reviews';
import { lmsIdSchema } from './catalog';
import { lmsReferenceEventSchema } from './reference';
import { lmsDeviceSchema } from './learning';
// The receiver hashes the parsed JSON. Keep the original envelope field order.
const logFields = z.object({
  log_id: z.uuid(),
  event_time: z.iso.datetime(),
  user_id: lmsIdSchema,
  content_id: lmsIdSchema,
  event_name: z.enum([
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
  ]),
  progress_status: z.number().int().min(0).max(100),
  score: z.number().int().min(0).max(100).nullable(),
  schema_version: z.literal('1.0'),
  batch_id: z.string().max(20).nullable(),
  device_os: lmsDeviceSchema,
  content_type: z.enum(['track', 'video', 'quiz']),
  track_id: lmsIdSchema,
  received_at: z.iso.datetime(),
});
const metricFields = logFields.omit({
  schema_version: true,
  batch_id: true,
  device_os: true,
  received_at: true,
});
function checkLog(p: z.infer<typeof metricFields>, ctx: z.RefinementCtx) {
  const expected =
    p.event_name === 'course_start'
      ? 'track'
      : p.event_name.startsWith('quiz_')
        ? 'quiz'
        : 'video';
  if (
    p.content_type !== expected ||
    (p.event_name === 'quiz_submit' ? p.score === null : p.score !== null)
  )
    ctx.addIssue({
      code: 'custom',
      message: 'Event and content/score mismatch',
    });
}
export const learningLogSchema = logFields.superRefine(checkLog);
export const courseLogSchema = metricFields.superRefine(checkLog);
export const learningDetailSchema = z
  .object({
    log_id: z.uuid(),
    playback: z
      .object({
        position_sec: z.number().finite().nonnegative(),
        prev_position_sec: z.number().finite().nonnegative().nullable(),
        playback_rate: z.union([
          z.literal(1),
          z.literal(1.5),
          z.literal(2),
          z.literal(8),
        ]),
      })
      .nullable(),
    answers: z
      .array(
        z.object({
          question_id: lmsIdSchema,
          selected_choice_index: z.number().int().nonnegative().nullable(),
          is_correct: z.boolean(),
        }),
      )
      .min(1)
      .max(100)
      .nullable(),
  })
  .superRefine((p, ctx) => {
    if (
      (p.playback === null) === (p.answers === null) ||
      (p.answers &&
        new Set(p.answers.map((a) => a.question_id)).size !== p.answers.length)
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Exactly one unique detail kind is required',
      });
  });
const envelope = {
  event_id: z.uuid(),
  version: z.literal(1),
  occurred_at: z.iso.datetime(),
  producer: z.literal('lms_api'),
  traceparent: z
    .string()
    .regex(/^00-[a-f0-9]{32}-[a-f0-9]{16}-[a-f0-9]{2}$/)
    .optional(),
};
// Unknown fields are stripped per the event compatibility policy; unknown versions/types fail closed.
export const lmsLearningEnvelopeSchema = z.discriminatedUnion('type', [
  z.object({
    ...envelope,
    type: z.literal('lms.learning_log.recorded'),
    payload: learningLogSchema,
  }),
  z.object({
    ...envelope,
    type: z.literal('lms.learning_detail.recorded'),
    payload: learningDetailSchema,
  }),
]);
export type LmsLearningEnvelope = z.infer<typeof lmsLearningEnvelopeSchema>;

export const lmsEventEnvelopeSchema = z.union([
  lmsLearningEnvelopeSchema,
  z.object({
    ...envelope,
    type: z.literal('lms.review.changed'),
    payload: lmsReviewEventSchema,
  }),
  z.object({
    ...envelope,
    type: z.literal('lms.reference.updated'),
    payload: lmsReferenceEventSchema,
  }),
]);
export type LmsEventEnvelope = z.infer<typeof lmsEventEnvelopeSchema>;
