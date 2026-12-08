'use client';
import { useCalendarEvents } from '@/features/home/hooks/useCalendarEvents';
import { canManageCompany } from '@/features/company/utils/permissions';

import { useApiMutation } from '@/lib/api/use-api-mutation';
import { persistCalendarEvent } from '../api/calendar';
import { eventTitleSchema } from '../schemas/calendar';
import { useState } from 'react';

import { useHomeSpaces } from '@/features/home/hooks/useHomeSpaces';

import {
  dateKey,
  type CalendarEvent,
} from '@/features/home/utils/calendarData';

export function useCalendar({
  sample = false,
  initialDate,
}: {
  sample?: boolean;
  initialDate?: string;
}) {
  const { product, events, save } = useCalendarEvents(sample);
  const mutation = useApiMutation({
    mutationFn: persistCalendarEvent,
    invalidate: () =>
      product?.account.user ? [['private', product.account.user.id]] : [],
    errorToast: false,
  });
  const busy = mutation.isPending;
  const spaces = useHomeSpaces(sample);
  const valid =
    initialDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(initialDate) &&
    !Number.isNaN(new Date(initialDate + 'T12:00').getTime());
  const start = valid
    ? new Date(initialDate + 'T12:00')
    : sample
      ? new Date(2026, 11, 2)
      : new Date();
  const [month, setMonth] = useState(start),
    [selected, select] = useState(dateKey(start));
  const [filters, setFilters] = useState<string[]>([
    'report',
    'review',
    'team',
  ]);
  const [draft, setDraft] = useState<CalendarEvent | null>(null),
    [error, setError] = useState('');

  const editable =
    !product ||
    !draft?.version ||
    draft.authorId === product.account.user?.id ||
    canManageCompany(product.spaces.find((s) => s.id === draft.spaceId));
  async function persist(remove = false) {
    if (!draft || busy || !editable) return;
    const title = eventTitleSchema.safeParse(draft.title);
    if (!title.success) {
      setError(title.error.issues[0].message);
      return;
    }
    if (!product) {
      const ok = save((current) => [
        ...current.filter((e) => e.id !== draft.id),
        ...(remove ? [] : [{ ...draft, title: draft.title.trim() }]),
      ]);
      if (ok) setDraft(null);
      else setError('저장하지 못했어요. 다시 시도해 주세요.');
      return;
    }
    if (!draft.spaceId) {
      setError('부서를 선택해 주세요.');
      return;
    }
    setError('');
    try {
      await mutation.mutateAsync({ draft, remove });
      setDraft(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장하지 못했어요.');
    }
  }
  const shown = events.filter((e) => filters.includes(e.kind));
  const dayEvents = shown
    .filter((e) => e.date === selected)
    .sort((a, b) => a.time.localeCompare(b.time));
  const today = sample ? '2026-12-02' : dateKey(new Date());
  return {
    sample,
    product,
    busy,
    spaces,
    month,
    setMonth,
    selected,
    select,
    filters,
    setFilters,
    draft,
    setDraft,
    error,
    setError,
    events,
    editable,
    persist,
    shown,
    dayEvents,
    today,
  };
}
export type CalendarState = ReturnType<typeof useCalendar>;
