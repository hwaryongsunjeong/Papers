import { expect, it } from 'vitest';
import { parentMailSchema } from '@papers/schemas';
import { deliveryMessage, waitingForDelivery } from './ParentMailHistory';

it('polls only pending and delayed deliveries for the first 30 minutes', () => {
  const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const now = '2026-12-18T03:00:00.000Z';
  const sent = {
    id,
    document_id: id,
    source_version: 1,
    learner_user_id: 'u1',
    requested_by: { id, name: '직원' },
    recipient_email_masked: 'x***@example.com',
    scheduled_at: null,
    version: 3,
    can_cancel: false,
    created_at: now,
    updated_at: now,
    status: 'sent',
    sent_at: now,
  };
  const deadline = Date.parse(now) + 1800000;
  expect(waitingForDelivery(parentMailSchema.parse(sent), deadline - 1)).toBe(
    true,
  );
  for (const status of [
    'delayed',
    'delivered',
    'bounced',
    'rejected',
    'complained',
  ]) {
    const mail = parentMailSchema.parse({
      ...sent,
      delivery: { status, detail: null, occurred_at: now },
    });
    expect(waitingForDelivery(mail, deadline - 1)).toBe(status === 'delayed');
    expect(waitingForDelivery(mail, deadline)).toBe(false);
  }
  expect(
    deliveryMessage({
      status: 'bounced',
      detail: 'Transient/General',
      occurred_at: now,
    }),
  ).toContain('일시적으로');
});
