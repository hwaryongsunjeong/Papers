'use client';
import { useCalendarEvents } from '@/features/home/hooks/useCalendarEvents';
import { canManageCompany } from '@/features/company/utils/permissions';

import { useApiMutation } from '@/lib/api/use-api-mutation';
import { persistCalendarEvent } from '../api/calendar';
import { eventTitleSchema } from '../schemas/calendar';
import { useState } from 'react';
import { z } from 'zod';
import {
  validateCalendarEvent,
  occursOn,
  repeatEvents,
  conflictingEvents,
} from '../utils/calendarLayout';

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
  async function persist(remove = false, event = draft) {
    const draft = event;
    if (!draft || busy) return;
    if (
      product &&
      draft.version &&
      draft.authorId !== product.account.user?.id &&
      !canManageCompany(product.spaces.find((s) => s.id === draft.spaceId))
    )
      return;
    setError('');
    const title = eventTitleSchema.safeParse(draft.title);
    if (!title.success) {
      setError(title.error.issues[0].message);
      return;
    }
    const validation = validateCalendarEvent(draft);
    if (!remove && validation) {
      setError(validation);
      return;
    }
    const attendees = [
      ...new Set(
        (draft.attendees ?? [])
          .map((a) => a.trim().toLowerCase())
          .filter(Boolean),
      ),
    ];
    if (!remove && attendees.some((a) => !z.email().safeParse(a).success)) {
      setError('참석자 이메일 주소를 확인해 주세요.');
      return;
    }
    const series = repeatEvents(
      { ...draft, attendees, title: draft.title.trim() },
      draft.repeatCount ?? 4,
    );
    if (
      !remove &&
      !product &&
      draft.resource &&
      series.some((item) =>
        conflictingEvents(item, [...events, ...series]).some(
          (e) => e.resource === item.resource,
        ),
      )
    ) {
      setError(
        '같은 시간에 설비 예약이 있어요. 다른 시간이나 설비를 선택해 주세요.',
      );
      return;
    }
    if (!product) {
      const ok = save((current) => [
        ...current.filter((e) => e.id !== draft.id),
        ...(remove ? [] : series),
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
  function create(date = selected, time = '09:00') {
    setError('');
    select(date);
    setDraft({
      id: crypto.randomUUID(),
      date,
      time,
      title: '',
      kind: 'team',
      // DEFAULT: 새 일정은 개인 캘린더에 둔다. 팀에 보이려면 팀 일정을 고른다.
      space: '개인 일정',
      calendarId: 'personal',
      durationMs: 3600000,
      spaceId: product?.space?.id ?? product?.spaces[0]?.id,
    });
  }
  const shown = events.filter((e) => filters.includes(e.kind));
  const dayEvents = shown
    .filter((e) => occursOn(e, selected))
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
    create,
    shown,
    dayEvents,
    today,
  };
}
export type CalendarState = ReturnType<typeof useCalendar>;
