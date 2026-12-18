import { it, expect } from 'vitest';
import { mergeDelivery, normalizeDelivery } from './delivery.js';
import type { ParentMailDelivery } from '@papers/schemas';
const timestamp = '2026-12-18T12:00:00.000Z';
const mail = {
  messageId: 'abc-123',
  timestamp,
  tags: { 'papers-mail-id': ['10000000-0000-4000-8000-000000000001'] },
  destination: ['private@example.com'],
};
it('normalizes the six SES event types without retaining addresses or free text', () => {
  for (const [kind, event] of Object.entries({
    send: { eventType: 'Send' },
    reject: { eventType: 'Reject', reject: { reason: 'private@example.com' } },
    delivery: { eventType: 'Delivery', delivery: { timestamp } },
    delay: {
      eventType: 'DeliveryDelay',
      deliveryDelay: { timestamp, delayType: 'MailboxFull' },
    },
    complaint: {
      eventType: 'Complaint',
      complaint: { timestamp, complaintFeedbackType: 'abuse' },
    },
    bounce: {
      eventType: 'Bounce',
      bounce: {
        timestamp,
        bounceType: 'Transient',
        bounceSubType: 'General',
        diagnosticCode: 'private@example.com',
      },
    },
  })) {
    const result = normalizeDelivery({ mail, ...event });
    expect(result.kind).toBe(kind);
    expect(JSON.stringify(result)).not.toContain('private');
    expect(result.key).toMatch(/^[a-f0-9]{64}$/);
    if (kind === 'bounce') expect(result.detail).toBe('Transient/General');
  }
});
it('deduplicates equivalent timestamps and separates feedback IDs', () => {
  const complaint = (feedbackId: string, time: string) =>
    normalizeDelivery({
      eventType: 'Complaint',
      mail,
      complaint: { timestamp: time, feedbackId },
    }).key;
  expect(complaint('a', timestamp)).toBe(
    complaint('a', '2026-12-18T21:00:00+09:00'),
  );
  expect(complaint('a', timestamp)).not.toBe(complaint('b', timestamp));
  for (const tags of [undefined, { 'papers-mail-id': ['bad'] }])
    expect(() =>
      normalizeDelivery({ eventType: 'Send', mail: { ...mail, tags } }),
    ).toThrow();
});
it('keeps the highest priority result, then the latest time, for every ordering', () => {
  const results: ParentMailDelivery[] = (
    ['delayed', 'delivered', 'bounced', 'rejected', 'complained'] as const
  ).map((status, i) => ({
    status,
    detail: null,
    occurred_at: new Date(Date.parse(timestamp) + i).toISOString(),
  }));
  function check(left: ParentMailDelivery[], best: ParentMailDelivery | null) {
    if (!left.length) expect(best).toEqual(results.at(-1));
    for (const e of left)
      check(
        left.filter((x) => x !== e),
        mergeDelivery(mergeDelivery(best, e), e),
      );
  }
  check(results, null);
  expect(mergeDelivery(results[3], results[2])).toBe(results[3]);
  expect(mergeDelivery(results[2], results[3])).toBe(results[3]);
  expect(
    mergeDelivery(results[1], {
      ...results[0],
      occurred_at: '2027-01-01T00:00:00.000Z',
    }),
  ).toBe(results[1]);
});
