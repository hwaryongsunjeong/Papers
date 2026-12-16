import { z } from 'zod';
import { lmsIdSchema, lmsDifficultySchema } from '../../lms/v1/catalog';
import { documentUserRefSchema } from './documents';
export const improvementStatusSchema = z.enum(['planned', 'completed']);
const fields = {
  action: z.string().trim().min(1).max(2000),
  action_date: z.iso.date().refine((v) => Number(v.slice(0, 4)) >= 1000),
  content_id: lmsIdSchema.nullable(),
  status: improvementStatusSchema,
};
export const createImprovementSchema = z.strictObject({
  ...fields,
  request_id: z.uuid().toLowerCase(),
});
export const updateImprovementSchema = z.strictObject({
  ...fields,
  version: z.number().int().positive(),
});
export const deleteImprovementSchema = z.strictObject({
  version: z.number().int().positive(),
});
export const improvementSchema = z.strictObject({
  ...fields,
  id: z.uuid(),
  track_id: lmsIdSchema,
  author: documentUserRefSchema,
  version: z.number().int().positive(),
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
  editable: z.boolean(),
});
export const improvementsQuerySchema = z.strictObject({
  cursor: z.string().min(1).max(500).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const improvementsResponseSchema = z.strictObject({
  items: z.array(improvementSchema),
  next_cursor: z.string().nullable(),
});
export const improvementCourseSchema = z.strictObject({
  track_id: lmsIdSchema,
  title: z.string().min(1).max(200),
  category_name: z.string().max(40),
  difficulty: lmsDifficultySchema,
});
export const improvementCoursesQuerySchema = z.strictObject({
  after: lmsIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export const improvementCoursesResponseSchema = z.strictObject({
  items: z.array(improvementCourseSchema),
  next_cursor: lmsIdSchema.nullable(),
});
export const improvementCourseDetailSchema = improvementCourseSchema.extend({
  contents: z.array(
    z.strictObject({
      content_id: lmsIdSchema,
      title: z.string().max(200),
      content_type: z.enum(['video', 'quiz']),
    }),
  ),
});
export type CreateImprovement = z.infer<typeof createImprovementSchema>;
export type UpdateImprovement = z.infer<typeof updateImprovementSchema>;
export type ImprovementRecord = z.infer<typeof improvementSchema>;
export type ImprovementCourse = z.infer<typeof improvementCourseDetailSchema>;
export type ImprovementsQuery = z.infer<typeof improvementsQuerySchema>;
