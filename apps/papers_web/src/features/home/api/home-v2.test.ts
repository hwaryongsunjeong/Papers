import { afterEach, describe, expect, it, vi } from 'vitest';
import { authSessionSchema, calendarEventSchema } from '@papers/schemas';
import {
  eventInput,
  getActivities,
  getReportSummary,
  saveCalendar,
  saveEvent,
  saveFavorite,
} from './home-v2';
import { calendarWindow, mapCalendarEvents } from '../hooks/useServerCalendar';
import { monthDays } from '../utils/calendarData';
import { monthGrid, weekStart } from '../utils/calendarLayout';

const id = '10000000-0000-4000-8000-000000000001';
const calendarId = '20000000-0000-4000-8000-000000000001';
const session = authSessionSchema.parse({
  user: {
    id,
    login_id: 'staff@example.test',
    name: '직원',
    role: 'STAFF',
    department_key: 'service',
    is_active: true,
    must_change_password: false,
    created_at: '2026-12-01T00:00:00Z',
    version: 1,
  },
  csrf_token: 'x'.repeat(32),
});
const wire = calendarEventSchema.parse({
  id,
  calendar_id: calendarId,
  title: '팀 회의',
  start_at: '2026-12-15T15:00:00Z',
  end_at: '2026-12-17T15:00:00Z',
  all_day: true,
  kind: 'general',
  document_id: null,
  description: '안건',
  location: '온라인',
  meeting_url: 'https://example.test/meeting',
  scope: 'team',
  facility: { id: calendarId, name: '실제 회의실' },
  attendees: [
    { email: 'member@example.test', response: 'accepted', user_id: null },
  ],
  series: { series_id: id, repeat_rule: 'weekly', repeat_count: 4 },
  author: { id, name: '직원' },
  version: 3,
});
const mockFetch = (body: unknown, status = 200) => {
  const mock = vi
    .fn()
    .mockResolvedValue(
      new Response(status === 204 ? null : JSON.stringify(body), { status }),
    );
  vi.stubGlobal('fetch', mock);
  return mock;
};
afterEach(() => vi.unstubAllGlobals());

describe('calendar transport and shared contracts', () => {
  it('preserves IDs, attendees, response, duration and version when editing a fetched event', async () => {
    const [draft] = mapCalendarEvents([wire], []);
    const input = eventInput(draft);
    expect(input).toMatchObject({
      calendar_id: calendarId,
      facility_id: calendarId,
      description: '안건',
      attendees: [{ email: 'member@example.test', response: 'accepted' }],
      all_day: true,
    });
    expect(Date.parse(input.end_at) - Date.parse(input.start_at)).toBe(
      2 * 86400000,
    );
    expect(input).not.toHaveProperty('repeat');
    const fetch = mockFetch({ items: [wire] });
    await saveEvent({ ...draft, apply: 'series' }, false, session);
    expect(fetch.mock.calls[0][0]).toContain(
      `/v2/calendar-events/${id}?apply=series`,
    );
    expect(fetch.mock.calls[0][1]).toMatchObject({
      method: 'PATCH',
      credentials: 'include',
      headers: { 'X-CSRF-Token': session.csrf_token },
    });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({
      version: 3,
      facility_id: calendarId,
    });
  });
  it('sends recurrence only on creation, normalizes attendees and uses the shared schema', async () => {
    const [draft] = mapCalendarEvents([wire], []);
    const fetch = mockFetch({ items: [wire] });
    await saveEvent(
      {
        ...draft,
        version: undefined,
        attendees: [' A@example.test ', 'a@example.test'],
        repeat: 'monthly',
        repeatCount: 6,
      },
      false,
      session,
    );
    expect(fetch.mock.calls[0][1].method).toBe('POST');
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({
      repeat: { rule: 'monthly', count: 6 },
      attendees: [{ email: 'a@example.test', response: null }],
    });
    expect(() =>
      eventInput({ ...draft, meetingUrl: 'javascript:alert(1)' }),
    ).toThrow();
  });
  it('deletes a series without parsing incomplete form fields', async () => {
    const fetch = mockFetch(undefined, 204);
    await saveEvent(
      { ...mapCalendarEvents([wire], [])[0], title: '', apply: 'series' },
      true,
      session,
    );
    expect(fetch.mock.calls[0][0]).toContain('?apply=series');
    expect(fetch.mock.calls[0][1]).toMatchObject({
      method: 'DELETE',
      body: undefined,
    });
  });
  it('propagates facility conflicts and never silently reports a successful write', async () => {
    mockFetch(
      {
        code: 'FACILITY_BUSY',
        message: '설비가 사용 중입니다.',
        trace_id: 'test',
      },
      409,
    );
    await expect(
      saveEvent(mapCalendarEvents([wire], [])[0], false, session),
    ).rejects.toMatchObject({ status: 409, code: 'FACILITY_BUSY' });
  });
  it('validates calendar scope only at creation and handles authenticated favorite removal', async () => {
    const calendar = {
      id: calendarId,
      name: '새 이름',
      color: '#123456',
      scope: 'personal' as const,
    };
    let fetch = mockFetch({
      ...calendar,
      department_key: null,
      owner: { id, name: '직원' },
      built_in: false,
    });
    await saveCalendar(calendar, true, false, session);
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
      name: '새 이름',
      color: '#123456',
    });
    fetch = mockFetch(undefined, 204);
    await saveFavorite(' MEMBER@example.test ', true, session);
    expect(fetch.mock.calls[0][0]).toContain(
      '/me/calendar-member-favorites/member%40example.test',
    );
    expect(fetch.mock.calls[0][1].method).toBe('DELETE');
  });
  it('covers Sunday mini grids, Monday full grids and boundary weeks within the 62-day API limit', () => {
    for (let month = 0; month < 12; month++)
      for (const day of [1, 28]) {
        const date = new Date(2026, month, day),
          range = calendarWindow(date);
        const from = Date.parse(range.from),
          to = Date.parse(range.to);
        for (const d of [
          ...monthDays(date),
          ...monthGrid(date),
          weekStart(date),
        ]) {
          expect(d.getTime()).toBeGreaterThanOrEqual(from);
          expect(d.getTime()).toBeLessThan(to);
        }
        expect(to - from).toBeLessThanOrEqual(62 * 86400000);
      }
  });
});

it('uses department-scoped activity and authoritative report-summary responses', async () => {
  let fetch = mockFetch({ items: [], next_cursor: null });
  await expect(getActivities('lab')).resolves.toEqual({
    items: [],
    next_cursor: null,
  });
  expect(fetch.mock.calls[0][0]).toContain(
    'activities?department_key=lab&limit=20',
  );
  fetch = mockFetch({
    by_kind: [{ kind: 'general', count: 17 }],
    this_week: 3,
    latest: null,
    latest_lab_report: null,
  });
  await expect(getReportSummary()).resolves.toMatchObject({
    this_week: 3,
    by_kind: [{ kind: 'general', count: 17 }],
  });
  expect(fetch.mock.calls[0][0]).toContain('/v2/reports/summary');
});
