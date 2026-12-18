import { expect, it } from 'vitest';
import {
  createParentMailSchema,
  cancelParentMailSchema,
  parentMailSchema,
  parentMailRequestedEventSchema,
  parentMailCancelledEventSchema,
} from './parent-mail';
const id = '10000000-0000-4000-8000-000000000001';
const request = {
  request_id: id,
  expected_version: 1,
  expected_recipient_revision: 2,
};
it('accepts immediate/UTC scheduled requests but no client-selected recipients or content', () => {
  expect(createParentMailSchema.parse(request)).toEqual(request);
  expect(
    createParentMailSchema.safeParse({
      ...request,
      scheduled_at: '2027-01-01T03:00:00.000Z',
    }).success,
  ).toBe(true);
  for (const body of [
    { ...request, to: 'other@example.com' },
    { ...request, learner_user_id: 'other' },
    { ...request, subject: 'x' },
    { ...request, expected_version: 0 },
    { ...request, scheduled_at: '2027-01-01T12:00:00+09:00' },
  ])
    expect(createParentMailSchema.safeParse(body).success).toBe(false);
  expect(
    cancelParentMailSchema.safeParse({ expected_version: 1, status: 'sent' })
      .success,
  ).toBe(false);
});
it('requires state-specific timestamps/errors and does not expose snapshots or addresses', () => {
  const base = {
    id,
    document_id: id,
    source_version: 1,
    learner_user_id: 'u1',
    requested_by: { id, name: '직원' },
    recipient_email_masked: 'p***@example.com',
    scheduled_at: null,
    version: 1,
    can_cancel: true,
    created_at: '2026-12-17T00:00:00.000Z',
    updated_at: '2026-12-17T00:00:00.000Z',
  };
  expect(
    parentMailSchema.safeParse({ ...base, status: 'queued' }).success,
  ).toBe(true);
  const sent = {
    ...base,
    status: 'sent',
    sent_at: base.created_at,
    can_cancel: false,
  };
  const delivery = {
    status: 'delivered',
    detail: null,
    occurred_at: base.created_at,
  };
  expect(parentMailSchema.parse(sent)).toEqual(sent);
  expect(parentMailSchema.parse({ ...sent, delivery })).toEqual({
    ...sent,
    delivery,
  });
  for (const extra of [
    { status: 'queued', delivery },
    { status: 'scheduled' },
    { status: 'sent' },
    { status: 'failed' },
    { status: 'cancelled' },
    { status: 'queued', recipient_email: 'p@example.com' },
    { status: 'queued', snapshot: {} },
  ])
    expect(parentMailSchema.safeParse({ ...base, ...extra }).success).toBe(
      false,
    );
  expect(
    parentMailSchema.safeParse({
      ...base,
      status: 'failed',
      error_code: 'CONSENT_UNAVAILABLE',
      can_cancel: false,
    }).success,
  ).toBe(true);
});
it('publishes only routing metadata for request and cancellation', () => {
  const base = {
    event_id: id,
    version: 1,
    producer: 'document',
    occurred_at: '2026-12-17T00:00:00.000Z',
  };
  const event = {
    ...base,
    type: 'document.parent_mail.requested',
    payload: {
      mail_id: id,
      document_id: id,
      source_version: 1,
      not_before: base.occurred_at,
    },
  };
  expect(parentMailRequestedEventSchema.safeParse(event).success).toBe(true);
  expect(
    parentMailRequestedEventSchema.safeParse({
      ...event,
      payload: { ...event.payload, guardian_email: 'p@example.com' },
    }).success,
  ).toBe(false);
  expect(
    parentMailCancelledEventSchema.safeParse({
      ...base,
      type: 'document.parent_mail.cancelled',
      payload: { mail_id: id, document_id: id, version: 2 },
    }).success,
  ).toBe(true);
});

it('requires a positive dispatch generation without recipient/body overrides', async () => {
  const { parentMailDispatchEventSchema } = await import('./parent-mail');
  const event = {
    event_id: id,
    type: 'document.parent_mail.dispatch',
    version: 1,
    producer: 'document',
    occurred_at: '2026-12-17T00:00:00.000Z',
    payload: {
      mail_id: id,
      document_id: id,
      source_version: 1,
      dispatch_version: 1,
    },
  };
  expect(parentMailDispatchEventSchema.safeParse(event).success).toBe(true);
  for (const extra of [
    { dispatch_version: 0 },
    { to: 'other@example.com' },
    { body: 'mail' },
  ])
    expect(
      parentMailDispatchEventSchema.safeParse({
        ...event,
        payload: { ...event.payload, ...extra },
      }).success,
    ).toBe(false);
});
