'use client';
import { useState, type CSSProperties } from 'react';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Search,
  CalendarDays,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import {
  Button,
  Input,
  Checkbox,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Tabs,
  TabsList,
  TabsTrigger,
  FormSelect,
} from '@/components/ui';
import { AppFrame } from './AppFrame';
import { useStored } from '@/features/workspace/hooks/useStored';
import { useCalendar } from '../hooks/useCalendar';
import {
  CalendarEventDialog,
  initialCalendars,
  type LocalCalendar,
} from './CalendarEventDialog';
import {
  CalendarMonthView,
  CalendarTimeView,
  CalendarEventChip,
} from './CalendarViews';
import { dateKey, eventKinds } from '../utils/calendarData';
import { daysFrom, weekStart, eventStart } from '../utils/calendarLayout';
export function CalendarPage(props: Parameters<typeof useCalendar>[0]) {
  const model = useCalendar(props);
  const [view, setView] = useState('month'),
    [query, setQuery] = useState(''),
    [member, setMember] = useState(''),
    [hidden, setHidden] = useState<string[]>([]);
  const [calendars, setCalendars] = useStored<LocalCalendar[]>(
    'v8-local-calendars',
    initialCalendars,
  );
  const [favorites, setFavorites] = useStored<string[]>(
    'v8-calendar-favorites',
    [],
  );
  const [calendarDraft, setCalendarDraft] = useState<LocalCalendar | null>(
      null,
    ),
    [calendarError, setCalendarError] = useState('');
  const onCreate = (date = model.selected, time = '09:00') => {
    model.setError('');
    model.select(date);
    model.setDraft({
      id: crypto.randomUUID(),
      date,
      time,
      title: '',
      kind: 'team',
      space: '내 일정',
      calendarId: 'personal',
      visibility: 'private',
      durationMs: 3600000,
      spaceId: model.product?.space?.id ?? model.product?.spaces[0]?.id,
    });
  };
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
        shared: true,
      }))
    : calendars;
  return (
    <AppFrame sample={model.sample} spaces={model.spaces} base="/" home>
      <section
        data-workspace
        data-calendar
        className="flex w-full max-w-[1400px] self-center flex-col gap-5"
      >
        <header className="flex flex-wrap items-center justify-between gap-3">
          <PageTitle>캘린더</PageTitle>
          <Button onClick={() => onCreate()}>
            <Plus size={16} />
            일정 추가
          </Button>
        </header>
        <div className="grid gap-5 xl:grid-cols-[190px_minmax(0,1fr)]">
          <aside className="space-y-6 rounded-xl bg-muted/25 p-4 xl:bg-transparent xl:p-0">
            <label className="flex items-center gap-2 rounded-xl bg-muted/70 px-3">
              <Search size={15} className="shrink-0 text-muted-foreground" />
              <Input
                aria-label="일정 검색"
                placeholder="일정 검색"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-10 min-w-0 border-0 bg-transparent px-0 shadow-none"
              />
            </label>
            <section>
              <header className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold">내 캘린더</h2>
                {!model.product && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    aria-label="캘린더 만들기"
                    onClick={() => {
                      setCalendarError('');
                      setCalendarDraft({
                        id: crypto.randomUUID(),
                        name: '',
                        color: '#419d8b',
                        shared: true,
                      });
                    }}
                  >
                    <Plus size={15} />
                  </Button>
                )}
              </header>
              <div className="flex flex-wrap gap-x-4 gap-y-2 xl:block xl:space-y-2">
                {groups.map((c) => (
                  <div key={c.id} className="flex items-center gap-2">
                    <label className="flex min-w-0 flex-1 items-center gap-2 py-1 text-xs">
                      <Checkbox
                        aria-label={c.name}
                        checked={!hidden.includes(c.id)}
                        className="data-[state=checked]:border-(--calendar-color) data-[state=checked]:bg-(--calendar-color)"
                        style={{ '--calendar-color': c.color } as CSSProperties}
                        onCheckedChange={() =>
                          setHidden((h) =>
                            h.includes(c.id)
                              ? h.filter((id) => id !== c.id)
                              : [...h, c.id],
                          )
                        }
                      />
                      <span className="truncate">{c.name}</span>
                    </label>
                    {!model.product && (
                      <button
                        aria-label={`${c.name} 설정`}
                        className="p-1 text-muted-foreground"
                        onClick={() => {
                          setCalendarError('');
                          setCalendarDraft(c);
                        }}
                      >
                        <SlidersHorizontal size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h2 className="mb-3 text-xs font-semibold">일정 유형</h2>
              <div className="flex flex-wrap gap-x-4 gap-y-2 xl:block xl:space-y-2">
                {Object.entries(eventKinds).map(([kind, tone]) => (
                  <label
                    key={kind}
                    className="flex items-center gap-2 py-1 text-xs"
                  >
                    <Checkbox
                      aria-label={tone.name}
                      checked={model.filters.includes(kind)}
                      className="data-[state=checked]:border-(--calendar-color) data-[state=checked]:bg-(--calendar-color)"
                      style={
                        { '--calendar-color': tone.color } as CSSProperties
                      }
                      onCheckedChange={() =>
                        model.setFilters((f) =>
                          f.includes(kind)
                            ? f.filter((k) => k !== kind)
                            : [...f, kind],
                        )
                      }
                    />
                    {tone.name}
                  </label>
                ))}
              </div>
            </section>
            {!model.product && (
              <section>
                <h2 className="mb-3 text-xs font-semibold">구성원 일정</h2>
                <div className="flex items-center gap-1">
                  <Input
                    placeholder="참석자 이메일"
                    aria-label="구성원 일정 검색"
                    value={member}
                    onChange={(e) => setMember(e.target.value)}
                    className="h-9 min-w-0 text-xs"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="구성원 즐겨찾기"
                    disabled={!member.trim()}
                    onClick={() =>
                      setFavorites((f) =>
                        f.includes(member.trim())
                          ? f.filter((v) => v !== member.trim())
                          : [...f, member.trim()],
                      )
                    }
                  >
                    <Star
                      size={14}
                      className={
                        favorites.includes(member.trim())
                          ? 'fill-amber-400 text-amber-400'
                          : ''
                      }
                    />
                  </Button>
                </div>
                <div className="mt-2 space-y-1">
                  {favorites.map((m) => (
                    <button
                      key={m}
                      className={`block w-full truncate rounded-lg px-2 py-1.5 text-left text-xs ${m === member ? 'bg-muted' : 'text-muted-foreground'}`}
                      onClick={() => setMember(m === member ? '' : m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </section>
            )}
            {!model.product && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                공유·참석 응답·설비 예약은 이 브라우저의 미리보기입니다. 초대
                알림은 발송되지 않아요.
              </p>
            )}
          </aside>
          <div className="min-w-0 overflow-hidden rounded-2xl border border-border/60 bg-white">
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
              <h2 className="text-lg font-semibold">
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
                  검색 결과 {events.length}건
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
                onCreate={onCreate}
              />
            ) : (
              <CalendarTimeView
                key={view}
                model={model}
                events={events}
                days={days}
                onCreate={onCreate}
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
        <Dialog
          open={!!calendarDraft}
          onOpenChange={(open) => {
            if (!open) setCalendarDraft(null);
          }}
        >
          <DialogContent aria-describedby={undefined} className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CalendarDays size={20} />
                캘린더 설정
              </DialogTitle>
            </DialogHeader>
            {calendarDraft && (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = calendarDraft.name.trim();
                  if (!name) {
                    setCalendarError('이름을 입력해 주세요.');
                    return;
                  }
                  if (
                    calendars.some(
                      (c) => c.id !== calendarDraft.id && c.name === name,
                    )
                  ) {
                    setCalendarError('이미 사용 중인 이름이에요.');
                    return;
                  }
                  if (
                    setCalendars((c) => [
                      ...c.filter((v) => v.id !== calendarDraft.id),
                      { ...calendarDraft, name },
                    ])
                  )
                    setCalendarDraft(null);
                  else setCalendarError('캘린더를 저장하지 못했어요.');
                }}
              >
                <label className="grid gap-2 text-xs">
                  이름
                  <Input
                    autoFocus
                    required
                    maxLength={40}
                    value={calendarDraft.name}
                    onChange={(e) =>
                      setCalendarDraft({
                        ...calendarDraft,
                        name: e.target.value,
                      })
                    }
                  />
                </label>
                <label className="flex items-center gap-3 text-xs">
                  색상
                  <input
                    type="color"
                    className="size-8 rounded"
                    value={calendarDraft.color}
                    onChange={(e) =>
                      setCalendarDraft({
                        ...calendarDraft,
                        color: e.target.value,
                      })
                    }
                  />
                </label>
                <label className="grid gap-2 text-xs">
                  공유 범위
                  <FormSelect
                    value={calendarDraft.shared ? 'shared' : 'private'}
                    onValueChange={(v) =>
                      setCalendarDraft({
                        ...calendarDraft,
                        shared: v === 'shared',
                      })
                    }
                  >
                    <option value="private">개인 캘린더</option>
                    <option value="shared">공유 캘린더</option>
                  </FormSelect>
                </label>
                {calendarError && (
                  <p role="alert" className="text-xs text-destructive">
                    {calendarError}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  {!['personal', 'team'].includes(calendarDraft.id) &&
                    calendars.some((c) => c.id === calendarDraft.id) && (
                      <Button
                        type="button"
                        variant="ghost"
                        className="mr-auto text-destructive"
                        onClick={() => {
                          if (
                            model.events.some(
                              (e) => e.calendarId === calendarDraft.id,
                            )
                          ) {
                            setCalendarError(
                              '일정을 다른 캘린더로 옮긴 뒤 삭제해 주세요.',
                            );
                            return;
                          }
                          if (
                            setCalendars((c) =>
                              c.filter((v) => v.id !== calendarDraft.id),
                            )
                          )
                            setCalendarDraft(null);
                        }}
                      >
                        삭제
                      </Button>
                    )}
                  <Button type="submit">저장</Button>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </section>
    </AppFrame>
  );
}
