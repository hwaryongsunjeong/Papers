'use client';
import { useState } from 'react';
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
import { eventEnd } from '../utils/calendarLayout';
import type { CalendarState } from '../hooks/useCalendar';
import { useLocalCalendars } from '../hooks/useLocalCalendars';
import { eventScope, scopeText } from '../utils/localCalendars';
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
  const [calendars] = useLocalCalendars();
  // 서버 일정은 부서 캘린더에만 있어 모두 팀 공유다.
  const scope = model.product
    ? 'team'
    : eventScope(event.calendarId, calendars);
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
          {event.space || tone.name} · {scopeText[scope].name}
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
