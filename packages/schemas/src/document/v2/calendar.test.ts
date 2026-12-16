import { expect, it } from 'vitest';
import {
  createCalendarEventSchema,
  updateCalendarEventSchema,
  calendarEventsQuerySchema,
  updateCalendarSchema,
  calendarEmailSchema,
} from './calendar';
const base = {
  calendar_id: '8f21f3b6-1683-46d0-9dfd-3953a501eeed',
  title: '일정',
  start_at: '2026-12-16T01:00:00Z',
  end_at: '2026-12-16T02:00:00Z',
};
it('validates ranges, repetition, attendee duplicates and untrusted scope', () => {
  expect(createCalendarEventSchema.parse(base).kind).toBe('general');
  for (const extra of [
    { end_at: '2026-12-16T00:00:00Z' },
    { repeat: { rule: 'daily', count: 53 } },
    { scope: 'team' },
    { meeting_url: 'javascript:alert(1)' },
    { attendees: [{ email: 'A@x.com' }, { email: 'a@x.com' }] },
  ])
    expect(
      createCalendarEventSchema.safeParse({ ...base, ...extra }).success,
    ).toBe(false);
  expect(
    createCalendarEventSchema.safeParse({ ...base, end_at: base.start_at })
      .success,
  ).toBe(true);
  expect(
    createCalendarEventSchema.safeParse({
      ...base,
      end_at: base.start_at,
      facility_id: base.calendar_id,
    }).success,
  ).toBe(false);
});
it('PATCH never resets omitted fields to create defaults', () => {
  expect(
    updateCalendarEventSchema.parse({ version: 1, title: '수정' }),
  ).toEqual({ version: 1, title: '수정' });
  expect(updateCalendarEventSchema.safeParse({ version: 1 }).success).toBe(
    false,
  );
  expect(updateCalendarSchema.safeParse({ scope: 'personal' }).success).toBe(
    false,
  );
  expect(calendarEmailSchema.parse(' A@EXAMPLE.COM ')).toBe('a@example.com');
});
it('limits read windows to 62 days and validates filter IDs', () => {
  expect(
    calendarEventsQuerySchema.safeParse({
      from: '2026-01-01T00:00:00Z',
      to: '2026-04-01T00:00:00Z',
    }).success,
  ).toBe(false);
  expect(
    calendarEventsQuerySchema.parse({
      from: base.start_at,
      to: base.end_at,
      calendar_ids: base.calendar_id,
    }).calendar_ids,
  ).toEqual([base.calendar_id]);
});
