'use client';
import { useEffect, useRef } from 'react';
import { dateKey, type CalendarEvent } from '../utils/calendarData';
import { occursOn, timeSegments } from '../utils/calendarLayout';
import type { CalendarState } from '../hooks/useCalendar';
import { CalendarEventChip } from './CalendarEventChip';
export function CalendarTimeView({
  model,
  events,
  days,
  onCreate,
}: {
  model: CalendarState;
  events: CalendarEvent[];
  days: Date[];
  onCreate: (date: string, time?: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 8 * 48;
  }, []);
  return (
    <div>
      <div
        className="grid pl-12"
        style={{ gridTemplateColumns: `repeat(${days.length},minmax(0,1fr))` }}
      >
        {days.map((day) => (
          <div
            key={dateKey(day)}
            className="border-l border-border/50 px-1 py-3 text-center text-xs"
          >
            <span className="text-muted-foreground">
              {day.toLocaleDateString('ko-KR', { weekday: 'short' })}
            </span>
            <strong
              className={`mx-auto mt-1 grid size-7 place-items-center rounded-lg text-sm ${dateKey(day) === model.today ? 'bg-primary text-white' : ''}`}
            >
              {day.getDate()}
            </strong>
            <div className="mt-2 space-y-1">
              {events
                .filter((e) => e.allDay && occursOn(e, dateKey(day)))
                .map((e) => (
                  <CalendarEventChip
                    key={e.id}
                    model={model}
                    event={e}
                    compact
                  />
                ))}
            </div>
          </div>
        ))}
      </div>
      <div
        ref={scroller}
        className="max-h-[60dvh] overflow-auto border-t border-border/50"
      >
        <div
          className="relative grid min-w-[400px] pl-12"
          style={{
            gridTemplateColumns: `repeat(${days.length},minmax(0,1fr))`,
            height: 24 * 48,
          }}
        >
          <div className="absolute left-0 top-0 w-12">
            {Array.from({ length: 24 }, (_, h) => (
              <div
                key={h}
                className="h-12 pr-2 pt-1 text-right text-xs text-muted-foreground"
              >
                {String(h).padStart(2, '0')}:00
              </div>
            ))}
          </div>
          {days.map((day) => {
            const key = dateKey(day);
            const items = timeSegments(events, day);
            return (
              <div key={key} className="relative border-l border-border/50">
                {Array.from({ length: 24 }, (_, h) => (
                  <button
                    key={h}
                    className="block h-12 w-full border-b border-border/50 hover:bg-muted/50"
                    aria-label={`${key} ${h}시 일정 추가`}
                    onClick={() =>
                      onCreate(key, `${String(h).padStart(2, '0')}:00`)
                    }
                  />
                ))}
                {items.map(({ event: e, start, end, lane, columns }, i) => {
                  const width = 100 / columns;
                  return (
                    <div
                      key={`${e.id}-${i}`}
                      className="absolute px-0.5"
                      style={{
                        top: ((start - day.getTime()) / 3600000) * 48,
                        height: Math.max(25, ((end - start) / 3600000) * 48),
                        left: `${lane * width}%`,
                        width: `${width}%`,
                      }}
                    >
                      <CalendarEventChip event={e} model={model} compact />
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
