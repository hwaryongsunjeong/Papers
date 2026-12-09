import { dateKey, type CalendarEvent } from './calendarData';
export const dayMs = 86400000;
export function eventStart(e: CalendarEvent) {
  return new Date(`${e.date}T${e.allDay ? '00:00' : e.time || '09:00'}`);
}
export function eventEnd(e: CalendarEvent) {
  return new Date(
    eventStart(e).getTime() + (e.durationMs ?? (e.allDay ? dayMs : 3600000)),
  );
}
export function occursOn(e: CalendarEvent, date: string) {
  const start = new Date(`${date}T00:00`),
    end = new Date(`${date}T00:00`);
  end.setDate(end.getDate() + 1);
  return eventStart(e) < end && eventEnd(e) > start;
}
export function daysFrom(start: Date, count: number) {
  return Array.from(
    { length: count },
    (_, i) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  );
}
export function weekStart(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}
export function monthGrid(date: Date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1),
    last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  const start = weekStart(first);
  const count =
    Math.ceil(
      ((Date.UTC(last.getFullYear(), last.getMonth(), last.getDate()) -
        Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) /
        dayMs +
        1) /
        7,
    ) * 7;
  return daysFrom(start, count);
}
export function weekSegments(events: CalendarEvent[], days: Date[]) {
  const rows: boolean[][] = [];
  return [...events]
    .filter((e) => days.some((d) => occursOn(e, dateKey(d))))
    .sort(
      (a, b) =>
        eventStart(a).getTime() - eventStart(b).getTime() ||
        (b.durationMs ?? 0) - (a.durationMs ?? 0),
    )
    .map((event) => {
      const indexes = days
        .map((d, i) => (occursOn(event, dateKey(d)) ? i : -1))
        .filter((i) => i >= 0);
      const start = indexes[0],
        end = indexes[indexes.length - 1];
      let lane = rows.findIndex((row) => indexes.every((i) => !row[i]));
      if (lane < 0) {
        lane = rows.length;
        rows.push(Array(7).fill(false));
      }
      indexes.forEach((i) => (rows[lane][i] = true));
      return { event, start, end, lane };
    });
}
/** Materialize a bounded local series; changing an occurrence never silently changes its siblings. */
export function repeatEvents(event: CalendarEvent, count: number) {
  const n =
    event.repeat && event.repeat !== 'none'
      ? Math.min(52, Math.max(1, count))
      : 1;
  return Array.from({ length: n }, (_, i) => {
    const d = eventStart(event);
    if (event.repeat === 'monthly') {
      const day = d.getDate();
      d.setDate(1);
      d.setMonth(d.getMonth() + i);
      d.setDate(
        Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()),
      );
    } else d.setDate(d.getDate() + i * (event.repeat === 'weekly' ? 7 : 1));
    return {
      ...event,
      id: i ? `${event.id}-${i}` : event.id,
      date: dateKey(d),
      seriesId: n > 1 ? event.id : undefined,
      repeat: 'none' as const,
    };
  });
}
export function conflictingEvents(
  draft: CalendarEvent,
  events: CalendarEvent[],
) {
  return events.filter(
    (e) =>
      e.id !== draft.id &&
      eventStart(e) < eventEnd(draft) &&
      eventEnd(e) > eventStart(draft) &&
      ((!!draft.resource && e.resource === draft.resource) ||
        (draft.attendees ?? []).some((a) => e.attendees?.includes(a))),
  );
}
export function nextAvailable(draft: CalendarEvent, events: CalendarEvent[]) {
  const candidate = { ...draft };
  let time = eventStart(draft);
  for (let i = 0; i < 14 * 24 * 2; i++) {
    time = new Date(time.getTime() + 1800000);
    if (
      time.getHours() < 9 ||
      time.getHours() >= 18 ||
      [0, 6].includes(time.getDay())
    )
      continue;
    candidate.date = dateKey(time);
    candidate.time = `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`;
    if (
      eventEnd(candidate).getHours() * 60 + eventEnd(candidate).getMinutes() >
        18 * 60 ||
      eventEnd(candidate).getDate() !== time.getDate()
    )
      continue;
    if (!conflictingEvents(candidate, events).length) return candidate;
  }
  return null;
}

/** Keep each overlapping group at one column width, including chained overlaps. */
export function timeSegments(events: CalendarEvent[], date: Date) {
  const startOfDay = date.getTime(),
    nextDay = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1,
    ).getTime();
  const sorted = events
    .filter((e) => !e.allDay && occursOn(e, dateKey(date)))
    .map((event) => ({
      event,
      start: Math.max(startOfDay, eventStart(event).getTime()),
      end: Math.min(nextDay, eventEnd(event).getTime()),
      lane: 0,
      columns: 1,
    }))
    .sort((a, b) => a.start - b.start || b.end - a.end);
  let group: typeof sorted = [],
    ends: number[] = [],
    until = 0;
  const finish = () => {
    group.forEach((s) => (s.columns = ends.length));
    group = [];
    ends = [];
  };
  for (const segment of sorted) {
    if (segment.start >= until) finish();
    let lane = ends.findIndex((end) => end <= segment.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = segment.end;
    segment.lane = lane;
    group.push(segment);
    until = Math.max(until, segment.end);
  }
  finish();
  return sorted;
}
export function validateCalendarEvent(event: CalendarEvent) {
  const start = eventStart(event),
    duration = event.durationMs ?? 3600000;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(event.date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(event.time) ||
    !Number.isFinite(start.getTime()) ||
    dateKey(start) !== event.date
  )
    return '날짜와 시간을 확인해 주세요.';
  if (!Number.isFinite(duration) || duration <= 0)
    return '종료 일시는 시작 일시보다 늦어야 해요.';
  if (
    event.repeat &&
    event.repeat !== 'none' &&
    (!Number.isInteger(event.repeatCount ?? 4) ||
      (event.repeatCount ?? 4) < 1 ||
      (event.repeatCount ?? 4) > 52)
  )
    return '반복 횟수는 1~52 사이의 정수로 입력해 주세요.';
  return '';
}
