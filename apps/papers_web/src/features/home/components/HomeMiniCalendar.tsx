'use client';
import { useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCalendarEvents } from '../hooks/useCalendarEvents';
import { dateKey, monthDays } from '../utils/calendarData';
import { occursOn } from '../utils/calendarLayout';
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
      <div className="rounded-xl border border-border/70 bg-[#faf8f8] p-3 text-foreground">
        <div className="mb-3 flex items-center justify-between rounded-lg bg-white px-2 py-2">
          <button
            type="button"
            aria-label="이전 달"
            className="grid size-7 place-items-center rounded-md hover:bg-primary/8"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
            }
          >
            <ChevronLeft size={16} />
          </button>
          <strong className="text-sm font-semibold">
            {month.toLocaleDateString('ko-KR', {
              year: 'numeric',
              month: 'long',
            })}
          </strong>
          <button
            type="button"
            aria-label="다음 달"
            className="grid size-7 place-items-center rounded-md hover:bg-primary/8"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
            }
          >
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
          {'일월화수목금토'.split('').map((day) => (
            <span key={day} className="pb-2 text-muted-foreground">
              {day}
            </span>
          ))}
          {monthDays(month).map((day) => {
            const key = dateKey(day),
              hasEvent = personal.some((e) => occursOn(e, key));
            return (
              <button
                key={key}
                type="button"
                aria-label={`${key}${hasEvent ? ' 일정 있음' : ''}`}
                aria-pressed={key === selected}
                aria-current={key === today ? 'date' : undefined}
                onClick={() => setSelected(key)}
                className={cn(
                  'relative mx-auto grid size-8 place-items-center rounded-full text-xs hover:bg-primary/8',
                  day.getMonth() !== month.getMonth() &&
                    'text-muted-foreground/35',
                  key === today && 'font-bold text-primary',
                  key === selected &&
                    'bg-primary font-bold text-white hover:bg-primary/90',
                )}
              >
                {day.getDate()}
                {hasEvent && (
                  <span className="absolute right-0 top-0.5 size-1 rounded-full bg-primary" />
                )}
              </button>
            );
          })}
        </div>
      </div>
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
