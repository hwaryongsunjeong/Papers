'use client';
import { dateKey, type CalendarEvent } from '../utils/calendarData';
import { monthGrid, weekSegments } from '../utils/calendarLayout';
import type { CalendarState } from '../hooks/useCalendar';
import { CalendarEventChip } from './CalendarEventChip';
export function CalendarMonthView({
  model,
  events,
  onCreate,
}: {
  model: CalendarState;
  events: CalendarEvent[];
  onCreate: (date: string, time?: string) => void;
}) {
  const days = monthGrid(model.month);
  const weeks = Array.from({ length: days.length / 7 }, (_, i) =>
    days.slice(i * 7, i * 7 + 7),
  );
  return (
    <div className="flex flex-1 flex-col overflow-x-auto">
      <div className="flex min-w-[560px] flex-1 flex-col">
        <div className="grid grid-cols-7 border-b border-border/50">
          {'월화수목금토일'.split('').map((day, i) => (
            <span
              key={day}
              className={`py-3 text-center text-xs ${i === 6 ? 'text-rose-500' : 'text-muted-foreground'}`}
            >
              {day}
            </span>
          ))}
        </div>
        {weeks.map((week, i) => {
          const segments = weekSegments(events, week);
          const lanes = Math.max(2, ...segments.map((s) => s.lane + 1));
          return (
            <div
              key={i}
              className="relative grid flex-1 grid-cols-7 border-b border-border/50 last:border-b-0"
              style={{ minHeight: Math.max(100, 44 + lanes * 30) }}
            >
              {week.map((day) => {
                const key = dateKey(day);
                return (
                  <button
                    type="button"
                    key={key}
                    onClick={() => {
                      model.select(key);
                      onCreate(key);
                    }}
                    className={`flex items-start justify-end border-r border-border/50 p-2 text-xs last:border-r-0 hover:bg-muted/40 ${day.getMonth() !== model.month.getMonth() ? 'bg-muted/20 text-muted-foreground/45' : ''} ${key === model.today ? 'bg-primary/[0.025]' : ''}`}
                    aria-label={`${key} 일정 추가`}
                  >
                    <span
                      className={`grid size-7 place-items-center rounded-lg ${key === model.today ? 'bg-primary font-semibold text-white' : ''}`}
                    >
                      {day.getDate()}
                    </span>
                  </button>
                );
              })}
              <div
                className="pointer-events-none absolute inset-x-0 top-11 grid grid-cols-7 gap-y-1 px-1"
                style={{ gridAutoRows: 26 }}
              >
                {segments.map((s) => (
                  <div
                    key={s.event.id}
                    className="pointer-events-auto min-w-0 px-0.5"
                    style={{
                      gridColumn: `${s.start + 1} / ${s.end + 2}`,
                      gridRow: s.lane + 1,
                    }}
                  >
                    <CalendarEventChip
                      model={model}
                      event={s.event}
                      compact={s.end === s.start}
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
