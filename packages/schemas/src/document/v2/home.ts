import { z } from 'zod';
import { departmentKeySchema } from '../../identity/v2/auth';
import {
  documentSchema,
  documentKindSchema,
  documentStatusSchema,
  documentSummarySchema,
  documentUserRefSchema,
} from './documents';
export const activitiesQuerySchema = z.strictObject({
  department_key: departmentKeySchema,
  cursor: z.string().min(1).max(2000).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const activitiesResponseSchema = z.strictObject({
  items: z.array(
    z.strictObject({
      type: z.enum(['status_changed', 'comment']),
      document: z.strictObject({ id: z.uuid(), title: z.string() }),
      actor: documentUserRefSchema,
      to_status: documentStatusSchema.nullable(),
      comment_excerpt: z.string().max(200).nullable(),
      created_at: z.iso.datetime(),
    }),
  ),
  next_cursor: z.string().nullable(),
});
export const reportSummaryResponseSchema = z.strictObject({
  by_kind: z.array(
    z.strictObject({
      kind: documentKindSchema,
      count: z.number().int().nonnegative(),
    }),
  ),
  this_week: z.number().int().nonnegative(),
  latest: documentSummarySchema.nullable(),
  latest_lab_report: z
    .strictObject({
      id: z.uuid(),
      title: z.string(),
      report_data: documentSchema.shape.report_data,
    })
    .nullable(),
});
export type ActivitiesQuery = z.infer<typeof activitiesQuerySchema>;
