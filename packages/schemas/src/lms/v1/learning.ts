import { z } from 'zod';
import { lmsIdSchema } from './catalog';
export const lmsDeviceSchema = z.enum([
  'Windows',
  'macOS',
  'Linux',
  'Android',
  'iOS',
  'Other',
]);
const common = {
  log_id: z.uuid(),
  event_time: z.iso.datetime(),
  user_id: lmsIdSchema,
  content_id: lmsIdSchema,
  device_os: lmsDeviceSchema,
};
export const lmsEventSchema = z.strictObject({
  ...common,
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
    'quiz_retry',
  ]),
  position_sec: z.number().finite().min(0).max(86400).optional(),
  previous_position_sec: z.number().finite().min(0).max(86400).optional(),
  watched_sec: z.number().finite().min(0).max(86400).optional(),
  playback_rate: z
    .union([z.literal(1), z.literal(1.5), z.literal(2), z.literal(8)])
    .optional(),
});
export const lmsQuizSubmitSchema = z.strictObject({
  ...common,
  answers: z
    .array(
      z.strictObject({
        question_id: lmsIdSchema,
        choice_index: z.number().int().min(0).max(100).nullable(),
      }),
    )
    .min(1)
    .max(100),
});
export const lmsEventResultSchema = z.object({
  log_id: z.uuid(),
  completed: z.boolean(),
  progress_status: z.number().int().min(0).max(100),
});
export const lmsQuizResultSchema = lmsEventResultSchema.extend({
  score: z.number().int().min(0).max(100),
  correct: z.number().int().nonnegative(),
  questions: z.array(
    z.object({
      question_id: lmsIdSchema,
      correct_choice_index: z.number().int().nonnegative(),
      explanation: z.string().nullable(),
      correct: z.boolean(),
    }),
  ),
});
export const lmsLearningContentSchema = z.object({
  content_id: lmsIdSchema,
  track_id: lmsIdSchema,
  title: z.string(),
  content_type: z.enum(['video', 'quiz']),
  duration_sec: z.number().int().positive().nullable(),
  summary: z.string().nullable(),
  questions: z.array(
    z.object({
      question_id: lmsIdSchema,
      prompt: z.string(),
      choices: z.array(
        z.object({
          choice_index: z.number().int().nonnegative(),
          text: z.string(),
        }),
      ),
    }),
  ),
});
export const lmsContentProgressSchema = z.object({
  position_sec: z.number().nonnegative(),
  watched_sec: z.number().nonnegative(),
  completed: z.boolean(),
});
export type LmsEvent = z.infer<typeof lmsEventSchema>;
export type LmsQuizSubmit = z.infer<typeof lmsQuizSubmitSchema>;
export type LmsQuizResult = z.infer<typeof lmsQuizResultSchema>;
export type LmsLearningContent = z.infer<typeof lmsLearningContentSchema>;
