import { z } from 'zod';
import { contentSchema } from '@/features/documents/schemas/document';
export const catalogItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  content: contentSchema,
  version: z.number().int(),
  authorId: z.string().nullable(),
  readOnly: z.boolean(),
});
export const catalogInputSchema = catalogItemSchema
  .pick({ name: true, description: true, category: true, content: true })
  .extend({ version: z.number().int().optional() });
