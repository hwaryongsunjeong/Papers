'use client';
import { CalendarLoadState } from './CalendarLoadState';
import Link from 'next/link';
import { CalendarDays, Plus, ArrowUpRight, Clock3 } from 'lucide-react';
import { Button } from '@/components/ui';
import { useCalendar } from '../hooks/useCalendar';
import { useLocalCalendars } from '../hooks/useLocalCalendars';
import { eventKinds } from '../utils/calendarData';
import { MiniMonthCalendar } from './MiniMonthCalendar';
import { CalendarEventDialog } from './CalendarEventDialog';
import { ToolPanelHeader } from './ToolPanel';

/** 우측 도구 패널의 캘린더: 미니 달력과 고른 날짜의 일정 */
export function CalendarToolPanel({
  sample,
  onClose,
}: {
  sample: boolean;
  onClose: () => void;
}) {
  const model = useCalendar({ sample });
  const [localCalendars] = useLocalCalendars();
  const calendars = model.remote ? model.calendars : localCalendars;
  return (
    <>
      <ToolPanelHeader
        icon={<CalendarDays size={17} />}
        title="캘린더"
        onClose={onClose}
      />
      <div
        data-calendar-tool
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-5"
      >
        <CalendarLoadState {...model} />
        <Button
          disabled={model.loading || !!model.loadError || model.busy}
          className="w-full shrink-0"
          onClick={() => model.create()}
        >
          <Plus size={15} />
          일정 등록하기
        </Button>
        <MiniMonthCalendar
          month={model.month}
          onMonth={model.setMonth}
          selected={model.selected}
          onSelect={model.select}
          today={model.today}
          events={model.shown}
        />
        <section className="min-h-32" aria-label="선택한 날짜의 일정">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="m-0 text-sm font-semibold">
              {model.selected === model.today
                ? '오늘의 일정'
                : `${Number(model.selected.slice(5, 7))}월 ${Number(model.selected.slice(8))}일 일정`}{' '}
              <span className="ml-1 text-primary">
                {model.dayEvents.length}
              </span>
            </h3>
            <button
              type="button"
              className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-primary"
              onClick={() => {
                model.select(model.today);
                model.setMonth(new Date(`${model.today}T12:00`));
              }}
            >
              오늘
            </button>
          </div>
          <div className="space-y-2">
            {model.dayEvents.map((event) => (
              <button
                type="button"
                key={event.id}
                className="flex w-full items-start gap-3 rounded-lg bg-white p-3 text-left transition-colors hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-primary"
                onClick={() => {
                  model.setError('');
                  model.setDraft({ ...event });
                }}
              >
                <span
                  className="mt-1.5 size-2 shrink-0 rounded-full"
                  style={{
                    background:
                      calendars.find((c) => c.id === event.calendarId)?.color ??
                      eventKinds[event.kind].color,
                  }}
                />
                <span className="min-w-0">
                  <span className="block break-words text-xs font-medium">
                    {event.title}
                  </span>
                  <span className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Clock3 size={11} />
                    {event.allDay ? '종일' : event.time}
                    {event.location ? ` · ${event.location}` : ''}
                  </span>
                </span>
              </button>
            ))}
            {!model.loading && !model.loadError && !model.dayEvents.length && (
              <p className="m-0 rounded-lg bg-white/60 px-4 py-5 text-center text-xs leading-relaxed text-muted-foreground">
                등록된 일정이 없어요.
              </p>
            )}
          </div>
        </section>
        <Link
          href={`/calendar?date=${model.selected}${sample ? '&preview=1' : ''}`}
          onClick={onClose}
          className="mt-auto flex shrink-0 items-center justify-between border-t border-black/[0.07] pt-4 text-xs font-medium text-primary"
        >
          전체 캘린더
          <ArrowUpRight size={15} />
        </Link>
      </div>
      <CalendarEventDialog {...model} calendars={calendars} />
    </>
  );
}
