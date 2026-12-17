import { z } from 'zod';
import { departmentKeySchema } from '../../identity/v2/auth';
import { documentKindSchema, documentStatusSchema } from './documents';

// Metadata only: reject extra payload fields so bodies and personal data cannot leak.
export const documentChangedPayloadSchema = z
  .strictObject({
    document_id: z.uuid(),
    version: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    change: z.enum(['created', 'updated', 'status_changed', 'deleted']),
    department_key: departmentKeySchema,
    kind: documentKindSchema,
    status: documentStatusSchema,
    deleted: z.boolean(),
  })
  .refine((value) => value.deleted === (value.change === 'deleted'), {
    message: 'deleted must match change',
  });
export const documentChangedEventSchema = z.strictObject({
  event_id: z.uuid(),
  type: z.literal('document.document.changed'),
  version: z.literal(1),
  occurred_at: z.iso.datetime(),
  producer: z.literal('document'),
  payload: documentChangedPayloadSchema,
});
export type DocumentChangedEvent = z.infer<typeof documentChangedEventSchema>;
