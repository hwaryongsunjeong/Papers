'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  calendarKey,
  getCalendars,
  getEvents,
  getFacilities,
  getFavorites,
} from '../api/home-v2';
import { monthGrid, weekStart, daysFrom } from '../utils/calendarLayout';
import { monthDays, dateKey, type CalendarEvent } from '../utils/calendarData';
import type { LocalCalendar } from '../utils/localCalendars';
import { z } from 'zod';
import {
  calendarEventsResponseSchema,
  calendarsResponseSchema,
} from '@papers/schemas';
export function calendarWindow(month: Date) {
  const days = [
    ...monthDays(month),
    ...monthGrid(month),
    ...daysFrom(weekStart(month), 7),
  ].sort((a, b) => a.getTime() - b.getTime());
  const end = new Date(days[days.length - 1]);
  end.setDate(end.getDate() + 1);
  return { from: days[0].toISOString(), to: end.toISOString() };
}
export function mapCalendarEvents(
  events: z.infer<typeof calendarEventsResponseSchema>['items'],
  calendars: z.infer<typeof calendarsResponseSchema>['items'],
): CalendarEvent[] {
  return events.map((e) => {
    const start = new Date(e.start_at);
    return {
      id: e.id,
      date: dateKey(start),
      time:
        String(start.getHours()).padStart(2, '0') +
        ':' +
        String(start.getMinutes()).padStart(2, '0'),
      title: e.title,
      kind: e.kind === 'general' ? 'team' : e.kind,
      space: calendars.find((c) => c.id === e.calendar_id)?.name ?? '',
      calendarId: e.calendar_id,
      version: e.version,
      authorId: e.author.id,
      documentId: e.document_id,
      durationMs: Date.parse(e.end_at) - Date.parse(e.start_at),
      description: e.description ?? '',
      location: e.location ?? '',
      meetingUrl: e.meeting_url ?? '',
      allDay: e.all_day,
      facilityId: e.facility?.id,
      resource: e.facility?.name,
      attendees: e.attendees.map((a) => a.email),
      attendeeResponses: Object.fromEntries(
        e.attendees.map((a) => [a.email, a.response]),
      ),
      seriesId: e.series?.series_id,
      repeat: e.series?.repeat_rule ?? 'none',
      repeatCount: e.series?.repeat_count,
      apply: 'this',
    };
  });
}
export function useServerCalendar(month: Date, sample = false) {
  const identity = useAuthenticatedIdentity();
  const session = sample ? null : identity;
  const key = [
    ...calendarKey,
    session?.user.id,
    session?.user.role,
    session?.user.department_key,
  ];
  const client = useQueryClient();
  const range = calendarWindow(month);
  const calendars = useQuery({
    queryKey: [...key, 'calendars'],
    queryFn: ({ signal }) => getCalendars(signal),
    enabled: !!session,
    retry: false,
  });
  const events = useQuery({
    queryKey: [...key, 'events', range.from, range.to],
    queryFn: ({ signal }) => getEvents(range.from, range.to, signal),
    enabled: !!session && !!calendars.data,
    retry: false,
  });
  const facilities = useQuery({
    queryKey: [...key, 'facilities'],
    queryFn: ({ signal }) => getFacilities(signal),
    enabled: !!session,
    retry: false,
  });
  const favorites = useQuery({
    queryKey: [...key, 'favorites'],
    queryFn: ({ signal }) => getFavorites(signal),
    enabled: !!session,
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    retry: false,
  });
  const list: LocalCalendar[] = (calendars.data?.items ?? []).map((c) => ({
    ...c,
    ownerId: c.owner.id,
    builtIn: c.built_in,
    editable:
      !!session &&
      (c.owner.id === session.user.id ||
        (c.scope === 'team' && session.user.role === 'LEAD')),
  }));
  const queries = [calendars, events, facilities, favorites];
  const error = queries.find((q) => q.isError)?.error;
  return {
    session,
    remote: !!session,
    calendars: list,
    events: mapCalendarEvents(
      events.data?.items ?? [],
      calendars.data?.items ?? [],
    ),
    facilities: facilities.data?.items ?? [],
    favorites: favorites.data?.items.map((f) => f.email) ?? [],
    loading: !!session && queries.some((q) => q.isPending),
    loadError: error?.message ?? '',
    retry: () => {
      void Promise.all(queries.map((q) => q.refetch()));
    },
    run: mutation.mutateAsync,
    busy: mutation.isPending,
  };
}
