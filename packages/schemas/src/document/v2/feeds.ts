import { z } from 'zod';
import { documentStatusSchema, documentUserRefSchema } from './documents';
export const documentRecordIdSchema = z.string().regex(/^[1-9][0-9]{0,19}$/);
export const documentFeedQuerySchema = z.strictObject({
  cursor: z.string().min(1).max(1024).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const notificationsQuerySchema = documentFeedQuerySchema.extend({
  unread: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});
const nextCursor = z.string().nullable();
export const documentHistoryResponseSchema = z.object({
  items: z.array(
    z.object({
      from_status: documentStatusSchema.nullable(),
      to_status: documentStatusSchema,
      actor: documentUserRefSchema,
      reason: z.string().nullable(),
      created_at: z.iso.datetime(),
    }),
  ),
  next_cursor: nextCursor,
});
export const documentCommentSchema = z.object({
  id: documentRecordIdSchema,
  document_id: z.uuid(),
  author: documentUserRefSchema,
  author_role: z.enum(['author', 'reviewer', 'cc']).nullable(),
  text: z.string().min(1).max(4000),
  parent_id: documentRecordIdSchema.nullable(),
  comment_type: z.enum(['general', 'rejection']),
  deleted: z.boolean().default(false),
  edited_at: z.iso.datetime().nullable(),
  created_at: z.iso.datetime(),
});
export const documentCommentsResponseSchema = z.object({
  items: z.array(documentCommentSchema),
  next_cursor: nextCursor,
});
export const documentNotificationSchema = z.object({
  id: documentRecordIdSchema,
  type: z.enum(['review-request', 'approve', 'reject', 'comment']),
  document: z.object({ id: z.uuid(), title: z.string() }),
  read: z.boolean(),
  created_at: z.iso.datetime(),
});
export const documentNotificationsResponseSchema = z.object({
  items: z.array(documentNotificationSchema),
  next_cursor: nextCursor,
  unread_count: z.number().int().nonnegative(),
});
export type DocumentFeedQuery = z.infer<typeof documentFeedQuerySchema>;
export type NotificationsQuery = z.infer<typeof notificationsQuerySchema>;

const commentText = z
  .string()
  .trim()
  .min(1, '댓글을 입력해 주세요.')
  .max(4000, '댓글은 4000자까지 입력할 수 있어요.');
export const createDocumentCommentRequestSchema = z.strictObject({
  text: commentText,
  parent_id: documentRecordIdSchema.nullable().optional(),
});
export const updateDocumentCommentRequestSchema = z.strictObject({
  text: commentText,
});
export type DocumentComment = z.infer<typeof documentCommentSchema>;
export type CreateDocumentCommentRequest = z.infer<
  typeof createDocumentCommentRequestSchema
>;
