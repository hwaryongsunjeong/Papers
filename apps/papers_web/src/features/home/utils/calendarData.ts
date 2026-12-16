export type CalendarEvent = {
  id: string;
  date: string;
  time: string;
  title: string;
  kind: 'report' | 'review' | 'team';
  space: string;
  spaceId?: string;
  version?: number;
  authorId?: string;
  documentId?: string | null;
  durationMs?: number;
  description?: string;
  location?: string;
  meetingUrl?: string;
  allDay?: boolean;
  calendarId?: string;
  attendees?: string[];
  resource?: string;
  facilityId?: string;
  attendeeResponses?: Record<
    string,
    'accepted' | 'declined' | 'tentative' | null
  >;
  apply?: 'this' | 'series';
  repeat?: 'none' | 'daily' | 'weekly' | 'monthly';
  repeatCount?: number;
  seriesId?: string;
  response?: 'accepted' | 'declined' | 'tentative';
};
export const eventKinds = {
  report: { name: '주간 보고', color: '#7a1f2e', background: '#f6e7ea' },
  review: { name: '검토 마감', color: '#557bff', background: '#e9eeff' },
  team: { name: '일반 일정', color: '#c38b26', background: '#fcf2dc' },
};
export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function monthDays(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  first.setDate(1 - first.getDay());
  return Array.from(
    { length: 42 },
    (_, i) =>
      new Date(first.getFullYear(), first.getMonth(), first.getDate() + i),
  );
}

export function calendarEvents(
  events: import('@/providers/ProductProvider').ServerEvent[],
  spaces: { id: string; name: string }[],
): CalendarEvent[] {
  return events.map((e) => {
    const start = new Date(e.startsAt);
    return {
      ...e,
      date: dateKey(start),
      time: `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`,
      space: spaces.find((s) => s.id === e.spaceId)?.name ?? '',
      durationMs: new Date(e.endsAt).getTime() - start.getTime(),
    };
  });
}
