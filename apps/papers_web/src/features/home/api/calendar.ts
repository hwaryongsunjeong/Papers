import { api } from '@/lib/api/client';
import type { CalendarEvent } from '../utils/calendarData';
import { eventInputSchema, eventSchema } from '../schemas/calendar';
export async function persistCalendarEvent(
  { draft, remove }: { draft: CalendarEvent; remove: boolean },
  csrf: string,
) {
  if (!draft.spaceId) throw new Error('부서를 선택해 주세요.');
  const path = `/spaces/${encodeURIComponent(draft.spaceId)}/events${draft.version ? '/' + encodeURIComponent(draft.id) : ''}`;
  if (remove)
    return api('document', path, {
      method: 'DELETE',
      csrf,
      body: { version: draft.version },
    });
  const start = new Date(draft.date + 'T' + draft.time);
  const input = eventInputSchema.parse({
    title: draft.title,
    startsAt: start.toISOString(),
    endsAt: new Date(
      start.getTime() + (draft.durationMs ?? 3600000),
    ).toISOString(),
    kind: draft.kind,
    documentId: draft.documentId ?? null,
  });
  return api('document', path, {
    method: draft.version ? 'PATCH' : 'POST',
    csrf,
    body: { ...input, ...(draft.version ? { version: draft.version } : {}) },
    schema: eventSchema,
  });
}
