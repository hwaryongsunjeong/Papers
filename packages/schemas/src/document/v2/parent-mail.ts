import { z } from 'zod';
import { lmsIdSchema } from '../../lms/v1/catalog';
import { documentFeedQuerySchema, documentRecordIdSchema } from './feeds';
import { documentUserRefSchema } from './documents';
const version = z.number().int().positive().max(4294967295);
export const parentMailStatusSchema = z.enum([
  'queued',
  'scheduled',
  'processing',
  'sent',
  'failed',
  'blocked',
  'cancelled',
]);
export const parentMailFailureSchema = z.enum([
  'CONSENT_DENIED',
  'CONSENT_UNAVAILABLE',
  'RECIPIENT_CHANGED',
  'SOURCE_UNAVAILABLE',
  'RENDER_FAILED',
  'SEND_FAILED',
  'DELIVERY_UNKNOWN',
]);
export const createParentMailSchema = z.strictObject({
  request_id: z.uuid(),
  expected_version: version,
  expected_recipient_revision: version,
  scheduled_at: z.iso.datetime({ precision: 3 }).optional(),
});
export const cancelParentMailSchema = z.strictObject({
  expected_version: version,
});
export const parentMailPreviewSchema = z.strictObject({
  document_id: z.uuid(),
  source_version: version,
  title: z.string(),
  learner: z.strictObject({ user_id: lmsIdSchema, name: z.string() }),
  guardian_email: z.email(),
  reference_revision: version,
  consent: z.strictObject({
    granted: z.boolean(),
    version,
    updated_at: z.iso.datetime(),
  }),
  requests_enabled: z.boolean(),
});
const common = {
  id: z.uuid(),
  document_id: z.uuid(),
  source_version: version,
  learner_user_id: lmsIdSchema,
  requested_by: documentUserRefSchema,
  recipient_email_masked: z.string().max(254),
  scheduled_at: z.iso.datetime().nullable(),
  version,
  can_cancel: z.boolean(),
  created_at: z.iso.datetime(),
  updated_at: z.iso.datetime(),
};
export const parentMailSchema = z.discriminatedUnion('status', [
  z.strictObject({ ...common, status: z.literal('queued') }),
  z.strictObject({
    ...common,
    status: z.literal('scheduled'),
    scheduled_at: z.iso.datetime(),
  }),
  z.strictObject({ ...common, status: z.literal('processing') }),
  // sent means SES accepted, not confirmed delivery to the recipient's mailbox.
  z.strictObject({
    ...common,
    status: z.literal('sent'),
    sent_at: z.iso.datetime(),
  }),
  z.strictObject({
    ...common,
    status: z.literal('failed'),
    error_code: parentMailFailureSchema,
  }),
  z.strictObject({
    ...common,
    status: z.literal('blocked'),
    error_code: parentMailFailureSchema,
  }),
  z.strictObject({
    ...common,
    status: z.literal('cancelled'),
    cancelled_at: z.iso.datetime(),
  }),
]);
export const parentMailsQuerySchema = documentFeedQuerySchema.extend({
  status: parentMailStatusSchema.optional(),
});
export const parentMailsResponseSchema = z.strictObject({
  items: z.array(parentMailSchema),
  next_cursor: z.string().nullable(),
});
export const parentMailHistoryResponseSchema = z.strictObject({
  items: z.array(
    z.strictObject({
      id: documentRecordIdSchema,
      version,
      action: z.enum([
        'requested',
        'scheduled',
        'cancelled',
        'processing',
        'retry_scheduled',
        'sent',
        'failed',
        'blocked',
      ]),
      status: parentMailStatusSchema,
      actor: documentUserRefSchema.nullable(),
      error_code: parentMailFailureSchema.nullable(),
      created_at: z.iso.datetime(),
    }),
  ),
  next_cursor: z.string().nullable(),
});
export const parentMailRequestedEventSchema = z.strictObject({
  event_id: z.uuid(),
  type: z.literal('document.parent_mail.requested'),
  version: z.literal(1),
  producer: z.literal('document'),
  occurred_at: z.iso.datetime(),
  payload: z.strictObject({
    mail_id: z.uuid(),
    document_id: z.uuid(),
    source_version: version,
    not_before: z.iso.datetime(),
  }),
});
export const parentMailCancelledEventSchema = z.strictObject({
  event_id: z.uuid(),
  type: z.literal('document.parent_mail.cancelled'),
  version: z.literal(1),
  producer: z.literal('document'),
  occurred_at: z.iso.datetime(),
  payload: z.strictObject({
    mail_id: z.uuid(),
    document_id: z.uuid(),
    version,
  }),
});
export type CreateParentMail = z.infer<typeof createParentMailSchema>;
export type CancelParentMail = z.infer<typeof cancelParentMailSchema>;
export type ParentMailsQuery = z.infer<typeof parentMailsQuerySchema>;
// Scheduler-generated delivery intent. A stale generation can never start another send.
export const parentMailDispatchEventSchema = z.strictObject({
  event_id: z.uuid(),
  type: z.literal('document.parent_mail.dispatch'),
  version: z.literal(1),
  producer: z.literal('document'),
  occurred_at: z.iso.datetime(),
  payload: z.strictObject({
    mail_id: z.uuid(),
    document_id: z.uuid(),
    source_version: version,
    dispatch_version: version,
  }),
});
export const parentMailEventSchema = z.discriminatedUnion('type', [
  parentMailRequestedEventSchema,
  parentMailCancelledEventSchema,
  parentMailDispatchEventSchema,
]);
export type ParentMailEvent = z.infer<typeof parentMailEventSchema>;
export type ParentMailFailure = z.infer<typeof parentMailFailureSchema>;
