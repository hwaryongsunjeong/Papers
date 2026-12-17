import { describe, expect, it } from 'vitest';
import { documentChangedEventSchema } from './events';
const event = {
  event_id: '7e6933e7-e4d3-4a43-a1f9-532e404e1539',
  type: 'document.document.changed',
  version: 1,
  occurred_at: '2026-12-16T05:00:00.000Z',
  producer: 'document',
  payload: {
    document_id: 'e0752c81-28c3-44de-bbe0-7ff9c93758e5',
    version: 1,
    change: 'created',
    department_key: 'service',
    kind: 'general',
    status: 'draft',
    deleted: false,
  },
};
describe('Document change wire contract', () => {
  it.each(['created', 'updated', 'status_changed', 'deleted'])(
    'accepts %s metadata',
    (change) => {
      expect(
        documentChangedEventSchema.parse({
          ...event,
          payload: { ...event.payload, change, deleted: change === 'deleted' },
        }).payload.change,
      ).toBe(change);
    },
  );
  it.each([
    { body: 'private document text' },
    { title: 'private title' },
    { deleted: true },
    { version: 0 },
    { department_key: 'other' },
  ])('rejects unsafe or inconsistent payload %j', (patch) => {
    expect(
      documentChangedEventSchema.safeParse({
        ...event,
        payload: { ...event.payload, ...patch },
      }).success,
    ).toBe(false);
  });
  it.each([
    { version: 2 },
    { producer: 'lms_api' },
    { type: 'unknown' },
    { occurred_at: 'yesterday' },
  ])('rejects invalid envelope %j', (patch) => {
    expect(
      documentChangedEventSchema.safeParse({ ...event, ...patch }).success,
    ).toBe(false);
  });
});
