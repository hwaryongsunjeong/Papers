'use client';
import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Plus } from 'lucide-react';
import { useCalendarEvents } from '../hooks/useCalendarEvents';
import { dateKey } from '../utils/calendarData';
import { occursOn } from '../utils/calendarLayout';
import { MiniMonthCalendar } from './MiniMonthCalendar';
export function HomeMiniCalendar() {
  const { events, product } = useCalendarEvents(false);
  const [month, setMonth] = useState(() => new Date());
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const today = dateKey(new Date());
  const personal = product
    ? events.filter((e) => e.authorId === product.account.user?.id)
    : events;
  const upcoming = personal
    .filter((e) => occursOn(e, selected))
    .sort((a, b) => a.time.localeCompare(b.time));
  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label="개인 캘린더">
      <Link
        href={`/calendar?date=${selected}`}
        className="flex items-center justify-center gap-2 rounded-lg bg-muted px-4 py-2.5 text-xs font-semibold text-foreground"
      >
        <Plus size={14} />
        일정 추가하기
      </Link>
      <MiniMonthCalendar
        month={month}
        onMonth={setMonth}
        selected={selected}
        onSelect={setSelected}
        today={today}
        events={personal}
      />
      <Link
        href={`/calendar?date=${selected}`}
        className="space-y-2 rounded-xl bg-[#f8edf0] p-4 text-foreground"
      >
        <span className="flex items-center gap-2 text-xs font-semibold text-primary">
          <CalendarDays size={14} />
          {selected.slice(5).replace('-', '월 ')}일 {upcoming[0]?.time}
        </span>
        <span className="block text-xs leading-relaxed">
          {upcoming[0]?.title ??
            '오늘은 어떤 일을 계획하고 있나요? 새 일정을 등록해 보세요.'}
          {upcoming.length > 1 ? ` 외 ${upcoming.length - 1}개` : ''}
        </span>
      </Link>
    </section>
  );
}
