'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCalendarEvents } from '../hooks/useCalendarEvents';
import { dateKey, monthDays } from '../utils/calendarData';
import { cn } from '@/lib/utils';

export function HomeMiniCalendar() {
  const { events, product } = useCalendarEvents(false);
  const [month, setMonth] = useState(() => new Date());
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const today = dateKey(new Date());
  const personal = product
    ? events.filter((e) => e.authorId === product.account.user?.id)
    : events;
  const upcoming = personal
    .filter((e) => e.date === selected)
    .sort((a, b) => a.time.localeCompare(b.time));
  return (
    <section
      className="flex min-w-0 flex-col rounded-xl bg-[#eef2f6] p-5"
      aria-label="개인 캘린더"
    >
      <header className="mb-3 flex items-center justify-between">
        <h2 className="m-0 text-[13px] font-semibold">내 캘린더</h2>
        <Link
          href={`/calendar?date=${selected}`}
          className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"
        >
          일정 관리 <ArrowUpRight size={13} />
        </Link>
      </header>
      <div className="mb-2 flex items-center justify-between">
        <strong className="text-[12px] font-medium">
          {month.toLocaleDateString('ko-KR', {
            year: 'numeric',
            month: 'long',
          })}
        </strong>
        <div className="flex gap-1">
          {[-1, 1].map((direction) => (
            <button
              key={direction}
              type="button"
              aria-label={direction < 0 ? '이전 달' : '다음 달'}
              onClick={() =>
                setMonth(
                  new Date(
                    month.getFullYear(),
                    month.getMonth() + direction,
                    1,
                  ),
                )
              }
              className="grid size-6 place-items-center rounded-md border-0 bg-transparent text-muted-foreground hover:bg-white"
            >
              {direction < 0 ? (
                <ChevronLeft size={14} />
              ) : (
                <ChevronRight size={14} />
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center text-[10px]">
        {'일월화수목금토'.split('').map((day) => (
          <span key={day} className="pb-1 text-muted-foreground">
            {day}
          </span>
        ))}
        {monthDays(month).map((day) => {
          const key = dateKey(day),
            hasEvent = personal.some((e) => e.date === key);
          return (
            <button
              key={key}
              type="button"
              aria-label={`${key}${hasEvent ? ' 일정 있음' : ''}`}
              aria-pressed={key === selected}
              aria-current={key === today ? 'date' : undefined}
              onClick={() => setSelected(key)}
              className={cn(
                'relative mx-auto grid size-6 place-items-center rounded-full border-0 bg-transparent text-[11px] transition-colors hover:bg-white',
                day.getMonth() !== month.getMonth() &&
                  'text-muted-foreground/40',
                key === today && 'font-bold text-[#3e607a]',
                key === selected &&
                  'bg-[#46677d] text-white hover:bg-[#3c5b70]',
              )}
            >
              {day.getDate()}
              {hasEvent && (
                <span className="absolute bottom-0.5 size-0.5 rounded-full bg-current" />
              )}
            </button>
          );
        })}
      </div>
      <Link
        href={`/calendar?date=${selected}`}
        className="mt-3 flex min-h-11 items-center gap-2 rounded-lg bg-white px-3 py-2 text-foreground"
      >
        <span className="h-7 w-0.5 shrink-0 rounded-full bg-[#84a3b9]" />
        <div className="min-w-0">
          <span className="block text-[10px] text-muted-foreground">
            {selected.slice(5).replace('-', '월 ')}일 {upcoming[0]?.time}
          </span>
          <span className="block truncate text-[11px] font-medium">
            {upcoming[0]?.title ?? '비어 있는 하루, 일정을 추가해 보세요'}
            {upcoming.length > 1 ? ` 외 ${upcoming.length - 1}개` : ''}
          </span>
        </div>
      </Link>
    </section>
  );
}
