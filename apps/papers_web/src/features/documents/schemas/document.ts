import { z } from 'zod';
import type { EditorBlock } from '@/features/editor/components/editorSchema';

// BlockNote owns each block type's props and inline content. Validate the
// transport envelope here without stripping custom blocks or their fields.
function isEditorBlock(value: unknown): value is EditorBlock {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  if ('type' in value && typeof value.type !== 'string') return false;
  if ('id' in value && typeof value.id !== 'string') return false;
  if (
    'children' in value &&
    (!Array.isArray(value.children) || !value.children.every(isEditorBlock))
  )
    return false;
  return true;
}
export const contentSchema = z.object({
  schemaVersion: z.literal(1),
  blocks: z.array(z.custom<EditorBlock>(isEditorBlock)),
});
export const documentSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  content: contentSchema,
  version: z.number().int().nonnegative(),
  status: z.enum(['draft', 'review', 'approved', 'rejected']),
  authorId: z.string(),
  reviewerId: z.string().nullable(),
  referenceIds: z.array(z.string()),
  currentReason: z.string().nullable(),
  templateId: z.string().nullable().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});
export const createDocumentSchema = z.object({
  title: z.string().max(300),
  templateId: z.string().optional(),
  content: contentSchema.optional(),
});
export const saveDocumentSchema = documentSchema
  .pick({
    version: true,
    title: true,
    content: true,
    reviewerId: true,
    referenceIds: true,
  })
  .extend({ title: z.string().max(300) });
export const commentSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  parentId: z.string().nullable(),
  body: z.string(),
});
export const commentsSchema = z.object({ items: z.array(commentSchema) });
export const commentInputSchema = z.object({
  body: z.string().trim().min(1).max(8000),
  parentId: z.string().nullable(),
});
export const historySchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      fromStatus: z.string(),
      toStatus: z.string(),
      reason: z.string().nullable(),
    }),
  ),
});
export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type SaveDocumentInput = z.infer<typeof saveDocumentSchema>;
export type Comment = z.infer<typeof commentSchema>;
