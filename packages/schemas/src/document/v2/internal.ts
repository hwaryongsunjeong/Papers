import { z } from 'zod';
import {
  departmentKeySchema,
  identityRoleSchema,
} from '../../identity/v2/auth';
import { documentKindSchema, documentStatusSchema } from './documents';
const boolQuery = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');
export const indexDocumentsQuerySchema = z
  .strictObject({
    updated_after: z.iso.datetime().optional(),
    include_deleted: boolQuery.optional(),
    // Compatibility with the current Omoki HttpDocumentSource.
    includeDeleted: boolQuery.optional(),
    cursor: z.string().min(1).max(2000).optional(),
    limit: z.coerce.number().int().min(1).max(500).default(100),
  })
  .refine(
    (q) =>
      q.include_deleted === undefined ||
      q.includeDeleted === undefined ||
      q.include_deleted === q.includeDeleted,
    'Conflicting deletion filters',
  );
export const indexDocumentItemSchema = z.object({
  id: z.uuid(),
  version: z.number().int().positive(),
  department_key: departmentKeySchema,
  status: documentStatusSchema,
  updated_at: z.iso.datetime(),
  deleted: z.boolean(),
  approved: z.boolean(),
  deleted_at: z.iso.datetime().nullable(),
});
export const indexDocumentsResponseSchema = z.object({
  items: z.array(indexDocumentItemSchema).max(500),
  next_cursor: z.string().nullable(),
});
export const indexContentSchema = indexDocumentItemSchema.extend({
  kind: documentKindSchema,
  title: z.string().min(1).max(200),
  text: z.string(),
});
export const documentSubjectSchema = z
  .strictObject({
    id: z.uuid(),
    role: identityRoleSchema,
    department_key: departmentKeySchema.nullable(),
  })
  .refine((u) =>
    u.role === 'ADMIN' ? u.department_key === null : u.department_key !== null,
  );
export const readableDocumentsRequestSchema = z.strictObject({
  user: documentSubjectSchema,
  document_ids: z.array(z.uuid()).min(1).max(50),
});
export const readableDocumentsResponseSchema = z.object({
  readable: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      version: z.number().int().positive(),
    }),
  ),
});
export const omokiAccessRequestSchema = z.strictObject({
  auth: z.strictObject({
    request_id: z.string().regex(/^[A-Za-z0-9._:-]{1,80}$/),
    user_id: z.uuid(),
  }),
  document_ids: z.array(z.uuid()).min(1).max(128),
});
export const omokiAccessDecisionSchema = z.discriminatedUnion('allowed', [
  z.object({
    allowed: z.literal(true),
    version: z.number().int().positive(),
    content_hash: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  z.object({ allowed: z.literal(false) }),
]);
export const omokiAccessResponseSchema = z.object({
  results: z.record(z.uuid(), omokiAccessDecisionSchema),
});
export type IndexDocumentsQuery = z.infer<typeof indexDocumentsQuerySchema>;
export type DocumentSubject = z.infer<typeof documentSubjectSchema>;
