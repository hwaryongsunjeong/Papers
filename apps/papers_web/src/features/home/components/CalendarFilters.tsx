'use client';
import type { CSSProperties, Dispatch, SetStateAction } from 'react';
import {
  Lock,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Users,
} from 'lucide-react';
import { Button, Input, Checkbox } from '@/components/ui';
import type { CalendarState } from '../hooks/useCalendar';
import { scopeText, type LocalCalendar } from '../utils/localCalendars';
import { eventKinds } from '../utils/calendarData';
import type { useStored } from '@/features/workspace/hooks/useStored';
type Props = {
  model: CalendarState;
  groups: LocalCalendar[];
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  hidden: string[];
  setHidden: Dispatch<SetStateAction<string[]>>;
  member: string;
  setMember: Dispatch<SetStateAction<string>>;
  favorites: string[];
  setFavorites: ReturnType<typeof useStored<string[]>>[1];
  setCalendarDraft: Dispatch<SetStateAction<LocalCalendar | null>>;
  setCalendarError: Dispatch<SetStateAction<string>>;
};
export function CalendarFilters({
  model,
  groups,
  query,
  setQuery,
  hidden,
  setHidden,
  member,
  setMember,
  favorites,
  setFavorites,
  setCalendarDraft,
  setCalendarError,
}: Props) {
  return (
    <aside className="grid content-start gap-5 rounded-xl bg-muted/25 p-4 @min-[500px]/calendar:grid-cols-2 @min-[1000px]/calendar:grid-cols-1 @min-[1000px]/calendar:bg-transparent @min-[1000px]/calendar:p-0">
      <label className="col-span-full flex items-center gap-2 rounded-xl bg-muted/70 px-3">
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
          <h2 className="m-0 text-xs font-semibold">내 캘린더</h2>
          {!model.product && (
            <Button
              size="icon"
              variant="ghost"
              className="size-7"
              aria-label="캘린더 만들기"
              disabled={model.loading || !!model.loadError || model.busy}
              onClick={() => {
                setCalendarError('');
                setCalendarDraft({
                  id: crypto.randomUUID(),
                  name: '',
                  color: '#419d8b',
                  scope: 'personal',
                });
              }}
            >
              <Plus size={15} />
            </Button>
          )}
        </header>
        <div className="flex flex-wrap gap-x-4 gap-y-2 @min-[1000px]/calendar:block @min-[1000px]/calendar:space-y-2">
          {groups.map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <label className="flex min-w-0 flex-1 items-center gap-2 py-1 text-xs">
                <Checkbox
                  aria-label={c.name}
                  disabled={model.remote && c.scope === 'team'}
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
                <span
                  className="ml-auto flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground"
                  title={scopeText[c.scope].hint}
                >
                  {c.scope === 'team' ? (
                    <Users size={12} aria-hidden />
                  ) : (
                    <Lock size={12} aria-hidden />
                  )}
                  {scopeText[c.scope].name}
                </span>
              </label>
              {!model.product && (!model.remote || c.editable) && (
                <button
                  aria-label={`${c.name} 설정`}
                  className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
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
        <h2 className="m-0 mb-3 text-xs font-semibold">일정 유형</h2>
        <div className="flex flex-wrap gap-x-4 gap-y-2 @min-[1000px]/calendar:block @min-[1000px]/calendar:space-y-2">
          {Object.entries(eventKinds).map(([kind, tone]) => (
            <label key={kind} className="flex items-center gap-2 py-1 text-xs">
              <Checkbox
                aria-label={tone.name}
                checked={model.filters.includes(kind)}
                className="data-[state=checked]:border-(--calendar-color) data-[state=checked]:bg-(--calendar-color)"
                style={{ '--calendar-color': tone.color } as CSSProperties}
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
          <h2 className="m-0 mb-3 text-xs font-semibold">구성원 일정</h2>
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
              disabled={!member.trim() || model.busy}
              onClick={() =>
                model.remote
                  ? void model.toggleFavorite(member)
                  : setFavorites((f) =>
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
      {!model.product && !model.remote && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          공유·참석 응답·설비 예약은 이 브라우저의 미리보기입니다. 초대 알림은
          발송되지 않아요.
        </p>
      )}
    </aside>
  );
}
