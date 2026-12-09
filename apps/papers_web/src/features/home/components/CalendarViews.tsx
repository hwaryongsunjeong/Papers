'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Clock3,
  AlignLeft,
  MapPin,
  Users,
  Pencil,
  Trash2,
  CalendarDays,
} from 'lucide-react';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  Button,
} from '@/components/ui';
import { dateKey, eventKinds, type CalendarEvent } from '../utils/calendarData';
import {
  eventEnd,
  occursOn,
  monthGrid,
  weekSegments,
  timeSegments,
} from '../utils/calendarLayout';
import type { CalendarState } from '../hooks/useCalendar';
import { canManageCompany } from '@/features/company/utils/permissions';
export function CalendarEventChip({
  event,
  model,
  compact = false,
}: {
  event: CalendarEvent;
  model: CalendarState;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const tone = eventKinds[event.kind];
  const allowed =
    !model.product ||
    event.authorId === model.product.account.user?.id ||
    canManageCompany(model.product.spaces.find((s) => s.id === event.spaceId));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`flex h-full min-h-7 w-full min-w-0 items-center gap-2 overflow-hidden rounded-md border-0 border-l-[3px] border-solid px-2 py-1 text-left text-xs ${compact ? '' : 'sm:px-3'}`}
          style={{
            borderLeftColor: tone.color,
            background: tone.background,
            color: tone.color,
          }}
          aria-label={`${event.title} ${event.date} ${event.allDay ? '종일' : event.time}`}
        >
          <span className="min-w-0 flex-1 truncate font-medium">
            {event.title}
          </span>
          {!compact && !event.allDay && (
            <span className="hidden shrink-0 text-xs opacity-75 sm:block">
              {event.time}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[min(92vw,420px)] space-y-4 rounded-2xl p-5"
      >
        <header className="flex items-start gap-3">
          <span
            className="mt-1.5 size-3 shrink-0 rounded-sm"
            style={{ background: tone.color }}
          />
          <h3 className="min-w-0 flex-1 break-words text-lg font-semibold">
            {event.title}
          </h3>
          {allowed && (
            <div className="flex gap-1">
              <Button
                size="icon"
                variant="ghost"
                aria-label="일정 수정"
                onClick={() => {
                  model.setError('');
                  model.setDraft(event);
                  setOpen(false);
                }}
              >
                <Pencil size={15} />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label="일정 삭제"
                disabled={model.busy}
                onClick={() => {
                  void model.persist(true, event).then(() => setOpen(false));
                }}
              >
                <Trash2 size={15} />
              </Button>
            </div>
          )}
        </header>
        <div className="flex gap-3 text-xs">
          <Clock3 size={16} className="shrink-0 text-muted-foreground" />
          <span>
            {event.date} {event.allDay ? '종일' : event.time}
            <br />
            {!event.allDay &&
              `~ ${dateKey(eventEnd(event))} ${eventEnd(event).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false })}`}
          </span>
        </div>
        {event.description && (
          <p className="flex gap-3 text-sm leading-relaxed">
            <AlignLeft
              size={16}
              className="mt-1 shrink-0 text-muted-foreground"
            />
            <span className="whitespace-pre-wrap">{event.description}</span>
          </p>
        )}
        {(event.location || event.resource) && (
          <p className="flex gap-3 text-xs">
            <MapPin size={16} />
            {[event.location, event.resource].filter(Boolean).join(' · ')}
          </p>
        )}
        {event.attendees?.some(Boolean) && (
          <p className="flex gap-3 break-all text-xs">
            <Users size={16} className="shrink-0" />
            {event.attendees.filter(Boolean).join(', ')}
          </p>
        )}
        {event.meetingUrl && /^https?:\/\//i.test(event.meetingUrl) && (
          <a
            href={event.meetingUrl}
            target="_blank"
            rel="noreferrer"
            className="block text-xs text-primary underline"
          >
            온라인 회의 참여
          </a>
        )}
        <p className="flex items-center gap-3 text-xs text-muted-foreground">
          <CalendarDays size={16} />
          {event.space || tone.name} ·{' '}
          {event.visibility === 'private' ? '나만 보기' : '공유 일정'}
        </p>
        {!model.product && event.attendees?.some(Boolean) && (
          <div className="flex flex-wrap gap-2 border-t border-border pt-3">
            {(['accepted', 'tentative', 'declined'] as const).map(
              (response, i) => (
                <Button
                  key={response}
                  size="sm"
                  variant={event.response === response ? 'default' : 'outline'}
                  onClick={() =>
                    void model.persist(false, { ...event, response })
                  }
                >
                  {['참석', '미정', '불참'][i]}
                </Button>
              ),
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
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
    <div className="overflow-x-auto">
      <div className="min-w-[560px]">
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
              className="relative grid grid-cols-7 border-b border-border/50 last:border-b-0"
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
