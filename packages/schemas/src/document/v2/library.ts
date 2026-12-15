import { z } from 'zod';
import { departmentKeySchema } from '../../identity/v2/auth';
import { documentBodySchema, documentUserRefSchema } from './documents';
import { documentRecordIdSchema } from './feeds';
export const libraryKindSchema = z.enum(['template', 'block']);
export const libraryScopeSchema = z.enum([
  'common',
  'service',
  'lab',
  'personal',
]);
const fields = {
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).default(''),
  scope: libraryScopeSchema,
  category_label: z.string().trim().min(1).max(120),
  content_blocks: documentBodySchema,
};
export const createLibraryItemSchema = z
  .object({ item_type: libraryKindSchema, ...fields })
  .strict();
export const updateLibraryItemSchema = z
  .object({ ...fields, version: z.number().int().positive() })
  .strict();
export const libraryItemSchema = createLibraryItemSchema
  .extend({
    id: documentRecordIdSchema,
    readonly: z.boolean(),
    author: documentUserRefSchema.nullable(),
    favorite: z.boolean(),
    version: z.number().int().positive(),
    updated_at: z.iso.datetime(),
  })
  .strip();
export const librarySummarySchema = libraryItemSchema.omit({
  content_blocks: true,
});
export const libraryListSchema = z.object({
  items: z.array(librarySummarySchema),
});
export const libraryRecentSchema = z.object({
  items: z.array(libraryItemSchema).max(50),
});
export const libraryQuerySchema = z
  .object({
    item_type: libraryKindSchema.optional(),
    scope: libraryScopeSchema.optional(),
    favorite: z.enum(['true', 'false']).optional(),
    q: z.string().trim().max(120).optional(),
  })
  .strict();
export const libraryUseSchema = z
  .object({ department_key: departmentKeySchema })
  .strict();
export const libraryRecentQuerySchema = libraryUseSchema.extend({
  item_type: libraryKindSchema,
});
export type LibraryItem = z.infer<typeof libraryItemSchema>;
export type LibrarySummary = z.infer<typeof librarySummarySchema>;
export type CreateLibraryItem = z.infer<typeof createLibraryItemSchema>;
export type UpdateLibraryItem = z.infer<typeof updateLibraryItemSchema>;
export type LibraryQuery = z.infer<typeof libraryQuerySchema>;
