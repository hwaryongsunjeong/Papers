'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { dateKey, monthDays, type CalendarEvent } from '../utils/calendarData';
import { occursOn } from '../utils/calendarLayout';

export function MiniMonthCalendar({
  month,
  onMonth,
  selected,
  onSelect,
  today,
  events,
}: {
  month: Date;
  onMonth: (date: Date) => void;
  selected: string;
  onSelect: (date: string) => void;
  today: string;
  events: CalendarEvent[];
}) {
  return (
    <div
      className="rounded-xl border border-border/70 bg-[#faf8f8] p-3 text-foreground"
      data-mini-month
    >
      <div className="mb-3 flex items-center justify-between rounded-lg bg-white px-1 py-2">
        <button
          type="button"
          aria-label="이전 달"
          className="grid size-8 place-items-center rounded-md hover:bg-primary/8 focus-visible:outline-2 focus-visible:outline-primary"
          onClick={() =>
            onMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
          }
        >
          <ChevronLeft size={16} />
        </button>
        <strong className="text-sm font-semibold" aria-live="polite">
          {month.toLocaleDateString('ko-KR', {
            year: 'numeric',
            month: 'long',
          })}
        </strong>
        <button
          type="button"
          aria-label="다음 달"
          className="grid size-8 place-items-center rounded-md hover:bg-primary/8 focus-visible:outline-2 focus-visible:outline-primary"
          onClick={() =>
            onMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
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
            hasEvent = events.some((e) => occursOn(e, key));
          return (
            <button
              key={key}
              type="button"
              aria-label={`${key}${hasEvent ? ' 일정 있음' : ''}`}
              aria-pressed={key === selected}
              aria-current={key === today ? 'date' : undefined}
              onClick={() => onSelect(key)}
              className={cn(
                'relative mx-auto grid size-8 place-items-center rounded-full text-xs hover:bg-primary/8 focus-visible:outline-2 focus-visible:outline-primary',
                day.getMonth() !== month.getMonth() &&
                  'text-muted-foreground/40',
                key === today && 'font-bold text-primary',
                key === selected &&
                  'bg-primary font-bold text-white hover:bg-primary/90',
              )}
            >
              {day.getDate()}
              {hasEvent && (
                <span
                  className={cn(
                    'absolute bottom-0.5 size-1 rounded-full',
                    key === selected ? 'bg-white' : 'bg-primary',
                  )}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
