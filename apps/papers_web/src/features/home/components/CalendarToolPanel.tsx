'use client';
import Link from 'next/link';
import { Dialog as Drawer } from 'radix-ui';
import { CalendarDays, Plus, X, ArrowUpRight, Clock3 } from 'lucide-react';
import { Button } from '@/components/ui';
import { useCalendar } from '../hooks/useCalendar';
import { useStored } from '@/features/workspace/hooks/useStored';
import { initialCalendars, type LocalCalendar } from '../utils/localCalendars';
import { eventKinds } from '../utils/calendarData';
import { MiniMonthCalendar } from './MiniMonthCalendar';
import { CalendarEventDialog } from './CalendarEventDialog';

export function CalendarToolPanel({
  open,
  onOpenChange,
  sample,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sample: boolean;
}) {
  const model = useCalendar({ sample });
  const [calendars] = useStored<LocalCalendar[]>(
    'v8-local-calendars',
    initialCalendars,
  );
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-black/15 duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
        <Drawer.Content
          aria-describedby={undefined}
          data-calendar-tool
          className="fixed inset-y-[var(--pb-shell-inset)] right-[52px] z-50 flex w-[300px] max-w-[calc(100vw-24px)] flex-col gap-5 overflow-y-auto rounded-xl border border-border/60 bg-background p-5 shadow-xl outline-none duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-right-4 data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right-4 data-[state=closed]:fade-out-0 motion-reduce:animate-none max-[681px]:right-3"
        >
          <header className="flex items-center justify-between">
            <Drawer.Title className="m-0 flex items-center gap-2 text-base font-semibold">
              <CalendarDays size={17} />
              캘린더
            </Drawer.Title>
            <Drawer.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                aria-label="캘린더 패널 닫기"
              >
                <X size={17} />
              </Button>
            </Drawer.Close>
          </header>
          <Button className="w-full shrink-0" onClick={() => model.create()}>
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
                className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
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
                  className="flex w-full items-start gap-3 rounded-lg bg-muted/45 p-3 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                  onClick={() => {
                    model.setError('');
                    model.setDraft({ ...event });
                  }}
                >
                  <span
                    className="mt-1.5 size-2 shrink-0 rounded-full"
                    style={{
                      background:
                        calendars.find((c) => c.id === event.calendarId)
                          ?.color ?? eventKinds[event.kind].color,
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
              {!model.dayEvents.length && (
                <p className="m-0 rounded-lg bg-muted/45 px-4 py-5 text-center text-xs leading-relaxed text-muted-foreground">
                  등록된 일정이 없어요.
                </p>
              )}
            </div>
          </section>
          <Link
            href={`/calendar?date=${model.selected}${sample ? '&preview=1' : ''}`}
            onClick={() => onOpenChange(false)}
            className="mt-auto flex shrink-0 items-center justify-between border-t border-border/70 pt-4 text-xs font-medium text-primary"
          >
            전체 캘린더
            <ArrowUpRight size={15} />
          </Link>
          <CalendarEventDialog {...model} calendars={calendars} />
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
