'use client';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { CalendarLoadState } from './CalendarLoadState';
import { pageLayouts } from '@/components/common/pageLayouts';
import { useState } from 'react';
import { Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Button, Tabs, TabsList, TabsTrigger } from '@/components/ui';
import { AppFrame } from './AppFrame';
import { useStored } from '@/features/workspace/hooks/useStored';
import { useCalendar } from '../hooks/useCalendar';
import { CalendarEventDialog } from './CalendarEventDialog';
import { useLocalCalendars } from '../hooks/useLocalCalendars';
import type { LocalCalendar } from '../utils/localCalendars';
import { CalendarSettingsDialog } from './CalendarSettingsDialog';
import { CalendarFilters } from './CalendarFilters';
import { CalendarMonthView } from './CalendarMonthView';
import { CalendarTimeView } from './CalendarTimeView';
import { CalendarEventChip } from './CalendarEventChip';
import { dateKey } from '../utils/calendarData';
import { daysFrom, weekStart, eventStart } from '../utils/calendarLayout';
export function CalendarPage(props: Parameters<typeof useCalendar>[0]) {
  const session = useAuthenticatedIdentity();
  return (
    <CalendarPageContent
      key={`${session?.user.id}-${session?.user.role}-${session?.user.department_key}`}
      {...props}
    />
  );
}
function CalendarPageContent(props: Parameters<typeof useCalendar>[0]) {
  const model = useCalendar(props);
  const [view, setView] = useState('month'),
    [query, setQuery] = useState(''),
    [member, setMember] = useState(''),
    [hidden, setHidden] = useState<string[]>([]);
  const [localCalendars, setCalendars] = useLocalCalendars();
  const [localFavorites, setFavorites] = useStored<string[]>(
    'v8-calendar-favorites',
    [],
  );
  const calendars = model.remote ? model.calendars : localCalendars;
  const favorites = model.remote ? model.favorites : localFavorites;
  const [calendarDraft, setCalendarDraft] = useState<LocalCalendar | null>(
      null,
    ),
    [calendarError, setCalendarError] = useState('');
  const navigate = (delta: number) => {
    const date = new Date(model.month);
    if (view === 'month') {
      date.setDate(1);
      date.setMonth(date.getMonth() + delta);
    } else date.setDate(date.getDate() + delta * (view === 'week' ? 7 : 1));
    model.setMonth(date);
    model.select(dateKey(date));
  };
  const events = model.shown.filter(
    (e) =>
      !hidden.includes(
        model.product ? (e.spaceId ?? '') : (e.calendarId ?? 'personal'),
      ) &&
      (!member ||
        e.attendees?.some((a) =>
          a.toLowerCase().includes(member.toLowerCase()),
        )) &&
      `${e.title} ${e.description ?? ''} ${e.location ?? ''} ${(e.attendees ?? []).join(' ')}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const days =
    view === 'week'
      ? daysFrom(weekStart(model.month), 7)
      : daysFrom(
          new Date(
            model.month.getFullYear(),
            model.month.getMonth(),
            model.month.getDate(),
          ),
          1,
        );
  const groups = model.product
    ? model.product.spaces.map((s) => ({
        id: s.id,
        name: s.name,
        color: '#7a1f2e',
        scope: 'team' as const,
      }))
    : calendars;
  return (
    <AppFrame sample={model.sample} spaces={model.spaces} base="/" home>
      <section data-workspace data-calendar className={pageLayouts.calendar}>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <PageTitle>캘린더</PageTitle>
          <Button
            disabled={model.loading || !!model.loadError || model.busy}
            onClick={() => model.create()}
          >
            <Plus size={16} />
            일정 추가
          </Button>
        </header>
        <CalendarLoadState {...model} />
        <div className={pageLayouts.calendarColumns}>
          <CalendarFilters
            model={model}
            groups={groups}
            query={query}
            setQuery={setQuery}
            hidden={hidden}
            setHidden={setHidden}
            member={member}
            setMember={setMember}
            favorites={favorites}
            setFavorites={setFavorites}
            setCalendarDraft={setCalendarDraft}
            setCalendarError={setCalendarError}
          />
          <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border/60 bg-white">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 p-4">
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="이전 기간"
                  onClick={() => navigate(-1)}
                >
                  <ChevronLeft size={17} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="다음 기간"
                  onClick={() => navigate(1)}
                >
                  <ChevronRight size={17} />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="ml-2"
                  onClick={() => {
                    model.setMonth(new Date(`${model.today}T12:00`));
                    model.select(model.today);
                  }}
                >
                  오늘
                </Button>
              </div>
              <h2 className="m-0 text-lg font-semibold">
                {model.month.toLocaleDateString('ko-KR', {
                  year: 'numeric',
                  month: 'long',
                  ...(view === 'day' ? { day: 'numeric' as const } : {}),
                })}
              </h2>
              <Tabs value={view} onValueChange={setView}>
                <TabsList>
                  {[
                    ['month', '월'],
                    ['week', '주'],
                    ['day', '일'],
                  ].map(([v, l]) => (
                    <TabsTrigger key={v} value={v} className="px-4 text-xs">
                      {l}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </header>
            {query || member ? (
              <div className="space-y-3 p-5">
                <p className="mb-4 text-xs text-muted-foreground">
                  현재 표시 기간 검색 결과 {events.length}건
                </p>
                {events
                  .sort(
                    (a, b) => eventStart(a).getTime() - eventStart(b).getTime(),
                  )
                  .map((e) => (
                    <div key={e.id} className="flex items-center gap-4">
                      <time className="w-24 shrink-0 text-xs text-muted-foreground">
                        {e.date}
                      </time>
                      <CalendarEventChip model={model} event={e} />
                    </div>
                  ))}
                {!events.length && (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    찾는 일정이 없어요.
                  </p>
                )}
              </div>
            ) : view === 'month' ? (
              <CalendarMonthView
                model={model}
                events={events}
                onCreate={model.create}
              />
            ) : (
              <CalendarTimeView
                key={view}
                model={model}
                events={events}
                days={days}
                onCreate={model.create}
              />
            )}
          </div>
        </div>
        {model.error && !model.draft && (
          <p role="alert" className="text-sm text-destructive">
            {model.error}
          </p>
        )}
        <CalendarEventDialog {...model} calendars={calendars} />
        <CalendarSettingsDialog
          model={model}
          calendarDraft={calendarDraft}
          setCalendarDraft={setCalendarDraft}
          calendars={calendars}
          setCalendars={setCalendars}
          calendarError={calendarError}
          setCalendarError={setCalendarError}
        />
      </section>
    </AppFrame>
  );
}
