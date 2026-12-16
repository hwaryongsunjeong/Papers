import { z } from 'zod';
import {
  activitiesResponseSchema,
  reportSummaryResponseSchema,
  calendarsResponseSchema,
  calendarSchema,
  calendarEventsResponseSchema,
  facilitiesResponseSchema,
  calendarFavoritesResponseSchema,
  createCalendarSchema,
  updateCalendarSchema,
  createCalendarEventSchema,
  updateCalendarEventSchema,
  type AuthSession,
} from '@papers/schemas';
import { documentRequest } from '@/features/documents/api/documents-v2';
import { eventStart } from '../utils/calendarLayout';
import type { CalendarEvent } from '../utils/calendarData';
export const calendarKey = ['document-v2', 'calendar'] as const;
export const homeKey = ['document-v2', 'home'] as const;
export const getActivities = (department: string, signal?: AbortSignal) =>
  documentRequest(
    'activities?department_key=' + encodeURIComponent(department) + '&limit=20',
    activitiesResponseSchema,
    { signal },
  );
export const getReportSummary = (signal?: AbortSignal) =>
  documentRequest('reports/summary', reportSummaryResponseSchema, { signal });
export const getCalendars = (signal?: AbortSignal) =>
  documentRequest('calendars', calendarsResponseSchema, { signal });
export const getFacilities = (signal?: AbortSignal) =>
  documentRequest('facilities', facilitiesResponseSchema, { signal });
export const getFavorites = (signal?: AbortSignal) =>
  documentRequest(
    'me/calendar-member-favorites',
    calendarFavoritesResponseSchema,
    { signal },
  );
export const getEvents = (from: string, to: string, signal?: AbortSignal) =>
  documentRequest(
    'calendar-events?' + new URLSearchParams({ from, to }),
    calendarEventsResponseSchema,
    { signal },
  );
export function eventInput(draft: CalendarEvent) {
  const start = eventStart(draft);
  return createCalendarEventSchema.parse({
    calendar_id: draft.calendarId,
    title: draft.title,
    start_at: start.toISOString(),
    end_at: new Date(
      start.getTime() + (draft.durationMs ?? 3600000),
    ).toISOString(),
    kind: draft.kind === 'team' ? 'general' : draft.kind,
    all_day: !!draft.allDay,
    document_id: draft.documentId ?? null,
    description: draft.description || null,
    location: draft.location || null,
    meeting_url: draft.meetingUrl || null,
    facility_id: draft.facilityId || null,
    attendees: [
      ...new Set(
        (draft.attendees ?? [])
          .map((v) => v.trim().toLowerCase())
          .filter(Boolean),
      ),
    ].map((email) => ({
      email,
      response: draft.attendeeResponses?.[email] ?? null,
    })),
    ...(!draft.version && draft.repeat && draft.repeat !== 'none'
      ? { repeat: { rule: draft.repeat, count: draft.repeatCount ?? 4 } }
      : {}),
  });
}
export function saveEvent(
  draft: CalendarEvent,
  remove: boolean,
  session: AuthSession,
) {
  const suffix = draft.version
    ? '/' + encodeURIComponent(draft.id) + '?apply=' + (draft.apply ?? 'this')
    : '';
  if (remove)
    return documentRequest('calendar-events' + suffix, z.void(), {
      method: 'DELETE',
      csrf: session.csrf_token,
    });
  const data = eventInput(draft);
  return documentRequest(
    'calendar-events' + suffix,
    calendarEventsResponseSchema,
    {
      method: draft.version ? 'PATCH' : 'POST',
      csrf: session.csrf_token,
      body: draft.version
        ? updateCalendarEventSchema.parse({ ...data, version: draft.version })
        : data,
    },
  );
}
export function saveCalendar(
  value: {
    id: string;
    name: string;
    color: string;
    scope: 'team' | 'personal';
  },
  existing: boolean,
  remove: boolean,
  session: AuthSession,
) {
  const path =
    'calendars' + (existing ? '/' + encodeURIComponent(value.id) : '');
  if (remove)
    return documentRequest(path, z.void(), {
      method: 'DELETE',
      csrf: session.csrf_token,
    });
  return documentRequest(path, calendarSchema, {
    method: existing ? 'PATCH' : 'POST',
    csrf: session.csrf_token,
    body: existing
      ? updateCalendarSchema.parse({ name: value.name, color: value.color })
      : createCalendarSchema.parse({
          name: value.name,
          color: value.color,
          scope: value.scope,
        }),
  });
}
export const saveFavorite = (
  email: string,
  remove: boolean,
  session: AuthSession,
) =>
  documentRequest(
    'me/calendar-member-favorites/' +
      encodeURIComponent(email.trim().toLowerCase()),
    z.void(),
    { method: remove ? 'DELETE' : 'PUT', csrf: session.csrf_token },
  );
