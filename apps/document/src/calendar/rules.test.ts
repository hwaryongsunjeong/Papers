import { expect, it } from 'vitest';
import { createCalendarEventSchema, type IdentityUser } from '@papers/schemas';
import {
  visibleCalendar,
  managesEvent,
  occurrences,
  overlaps,
} from './rules.js';
import { weekBounds, activityExcerpt } from '../v2/home.js';
const user = {
  id: 'staff',
  login_id: 'staff@example.test',
  name: '직원',
  must_change_password: false,
  created_at: '2026-12-01T00:00:00Z',
  version: 1,
  role: 'STAFF',
  department_key: 'service',
  is_active: true,
} as const satisfies IdentityUser;
it('keeps private calendars private even to leads/admin and attendees', () => {
  const personal = {
    scope: 'personal',
    department_key: null,
    owner_user_id: 'someone',
  };
  for (const role of ['STAFF', 'LEAD', 'ADMIN'] as const)
    expect(
      visibleCalendar(
        role === 'ADMIN'
          ? { ...user, role, department_key: null }
          : { ...user, role },
        personal,
      ),
    ).toBe(false);
  const team = {
    scope: 'team',
    department_key: 'service',
    owner_user_id: 'someone',
  };
  expect(visibleCalendar(user, team)).toBe(true);
  expect(managesEvent(user, team, 'someone')).toBe(false);
  expect(managesEvent({ ...user, role: 'LEAD' }, team, 'someone')).toBe(true);
  expect(visibleCalendar({ ...user, department_key: 'lab' }, team)).toBe(false);
});
it('anchors monthly recurrences in KST, clamps February, preserves duration and restores day 31', () => {
  const input = createCalendarEventSchema.parse({
    calendar_id: '8f21f3b6-1683-46d0-9dfd-3953a501eeed',
    title: '월말',
    start_at: '2027-01-30T15:00:00Z',
    end_at: '2027-01-30T16:00:00Z',
    repeat: { rule: 'monthly', count: 3 },
  });
  expect(occurrences(input).map((x) => x.start_at)).toEqual([
    '2027-01-30T15:00:00.000Z',
    '2027-02-27T15:00:00.000Z',
    '2027-03-30T15:00:00.000Z',
  ]);
  for (const e of occurrences(input))
    expect(Date.parse(e.end_at) - Date.parse(e.start_at)).toBe(3600000);
});
it('uses half-open reservations and Monday KST report weeks', () => {
  expect(
    overlaps(
      { start_at: '2026-12-16T00:00:00Z', end_at: '2026-12-16T01:00:00Z' },
      { start_at: '2026-12-16T01:00:00Z', end_at: '2026-12-16T02:00:00Z' },
    ),
  ).toBe(false);
  expect(weekBounds(new Date('2026-12-13T15:00:00Z'))).toEqual({
    from: '2026-12-13T15:00:00.000Z',
    to: '2026-12-20T15:00:00.000Z',
  });
});

it('bounds activity excerpts without splitting surrogate pairs', () => {
  const text = activityExcerpt('a' + '😀'.repeat(200))!;
  expect(text.length).toBeLessThanOrEqual(200);
  expect(text.endsWith('😀')).toBe(true);
  expect(activityExcerpt(null)).toBe(null);
});
