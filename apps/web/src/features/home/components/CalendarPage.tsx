'use client';
import { canManageCompany } from '@/features/company/model/permissions';

import { useProduct } from '@/features/workspace/model/ProductProvider';
import { calendarEvents } from '@/features/home/model/calendarData';
import { api } from '@/lib/api/client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { AppFrame } from '@/features/home/components/AppFrame';
import { useHomeSpaces } from '@/features/home/model/useHomeSpaces';
import { useStored } from '@/features/workspace/model/useStored';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button } from '@/components/ui/button';
import {
  calendarSeed,
  dateKey,
  eventKinds,
  monthDays,
  type CalendarEvent,
} from '@/features/home/model/calendarData';
import '@/styles/calendar.css';
export function CalendarPage({
  sample = false,
  initialDate,
}: {
  sample?: boolean;
  initialDate?: string;
}) {
  const product = useProduct();
  const [busy, setBusy] = useState(false);
  const spaces = useHomeSpaces(sample);
  const valid =
    initialDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(initialDate) &&
    !Number.isNaN(new Date(initialDate + 'T12:00').getTime());
  const start = valid
    ? new Date(initialDate + 'T12:00')
    : sample
      ? new Date(2026, 11, 2)
      : new Date();
  const [month, setMonth] = useState(start),
    [selected, select] = useState(dateKey(start));
  const [localEvents, save] = useStored<CalendarEvent[]>(
    sample ? 'calendar-preview' : 'calendar',
    sample ? calendarSeed : [],
  );
  const [filters, setFilters] = useState<string[]>([
    'report',
    'review',
    'team',
  ]);
  const [draft, setDraft] = useState<CalendarEvent | null>(null),
    [error, setError] = useState('');
  const events = product
    ? calendarEvents(product.events, product.spaces)
    : localEvents;
  const editable =
    !product ||
    !draft?.version ||
    draft.authorId === product.account.user?.id ||
    canManageCompany(product.spaces.find((s) => s.id === draft.spaceId));
  async function persist(remove = false) {
    if (!draft || busy || !editable) return;
    if (!draft.title.trim()) {
      setError('일정 제목을 입력해 주세요.');
      return;
    }
    if (!product) {
      const ok = save((current) => [
        ...current.filter((e) => e.id !== draft.id),
        ...(remove ? [] : [{ ...draft, title: draft.title.trim() }]),
      ]);
      if (ok) setDraft(null);
      else setError('저장하지 못했어요. 다시 시도해 주세요.');
      return;
    }
    if (!draft.spaceId) {
      setError('스페이스를 선택해 주세요.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const start = new Date(draft.date + 'T' + draft.time);
      await api(
        'document',
        `/spaces/${draft.spaceId}/events${draft.version ? '/' + draft.id : ''}`,
        {
          method: remove ? 'DELETE' : draft.version ? 'PATCH' : 'POST',
          csrf: product.account.csrfToken,
          body: remove
            ? { version: draft.version }
            : {
                title: draft.title.trim(),
                startsAt: start.toISOString(),
                endsAt: new Date(
                  start.getTime() + (draft.durationMs ?? 3600000),
                ).toISOString(),
                kind: draft.kind,
                documentId: draft.documentId ?? null,
                ...(draft.version ? { version: draft.version } : {}),
              },
        },
      );
      setDraft(null);
      await product.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장하지 못했어요.');
    } finally {
      setBusy(false);
    }
  }
  const shown = events.filter((e) => filters.includes(e.kind));
  const dayEvents = shown
    .filter((e) => e.date === selected)
    .sort((a, b) => a.time.localeCompare(b.time));
  const today = sample ? '2026-12-02' : dateKey(new Date());
  return (
    <AppFrame
      sample={sample}
      spaces={spaces}
      base={spaces.length ? `/spaces/${spaces[0].id}` : '/'}
      home
    >
      <div className="calendarPage">
        <section className="calendarMain">
          <header>
            <div>
              <button
                aria-label="이전 달"
                onClick={() =>
                  setMonth(
                    new Date(month.getFullYear(), month.getMonth() - 1, 1),
                  )
                }
              >
                <ChevronLeft size={18} />
              </button>
              <h1>
                {month.getFullYear()}년 {month.getMonth() + 1}월
              </h1>
              <button
                aria-label="다음 달"
                onClick={() =>
                  setMonth(
                    new Date(month.getFullYear(), month.getMonth() + 1, 1),
                  )
                }
              >
                <ChevronRight size={18} />
              </button>
              <Button
                variant="outline"
                onClick={() => {
                  setMonth(new Date(today + 'T12:00'));
                  select(today);
                }}
              >
                오늘
              </Button>
            </div>
            <div>
              {Object.entries(eventKinds).map(([kind, style]) => (
                <button
                  className="calendarFilter"
                  key={kind}
                  aria-pressed={filters.includes(kind)}
                  style={{
                    color: style.color,
                    background: filters.includes(kind)
                      ? style.background
                      : 'transparent',
                  }}
                  onClick={() =>
                    setFilters((f) =>
                      f.includes(kind)
                        ? f.filter((k) => k !== kind)
                        : [...f, kind],
                    )
                  }
                >
                  <i style={{ background: style.color }} />
                  {style.name}
                </button>
              ))}
              <Button
                onClick={() => {
                  setError('');
                  setDraft({
                    id: crypto.randomUUID(),
                    date: selected,
                    time: '09:00',
                    title: '',
                    kind: 'team',
                    space: '',
                    spaceId: product?.space?.id ?? product?.spaces[0]?.id,
                  });
                }}
              >
                <Plus size={14} />
                일정 추가
              </Button>
            </div>
          </header>
          <div className="calendarWeekdays">
            {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="calendarGrid">
            {monthDays(month).map((d) => {
              const key = dateKey(d),
                items = shown.filter((e) => e.date === key);
              return (
                <button
                  key={key}
                  className={
                    (key === selected ? 'selected ' : '') +
                    (d.getMonth() !== month.getMonth() ? 'outside' : '')
                  }
                  onClick={() => select(key)}
                  aria-label={`${d.getMonth() + 1}월 ${d.getDate()}일 일정 ${items.length}건`}
                >
                  <span className={key === today ? 'today' : ''}>
                    {d.getDate()}
                  </span>
                  {items.slice(0, 2).map((e) => (
                    <b
                      key={e.id}
                      style={{
                        background: eventKinds[e.kind].background,
                        color: eventKinds[e.kind].color,
                      }}
                    >
                      {e.title}
                    </b>
                  ))}
                  {items.length > 2 && <small>+{items.length - 2}개 더</small>}
                </button>
              );
            })}
          </div>
        </section>
        <aside className="calendarDetails">
          <small>일정 {dayEvents.length}건</small>
          <h2>
            {Number(selected.slice(5, 7))}월 {Number(selected.slice(8))}일
          </h2>
          {dayEvents.map((e) => (
            <button
              key={e.id}
              onClick={() => {
                setDraft({ ...e });
                setError('');
              }}
            >
              <i style={{ background: eventKinds[e.kind].color }} />
              <small>
                {e.time} · {eventKinds[e.kind].name}
              </small>
              <b>{e.title}</b>
              <span>{e.space}</span>
            </button>
          ))}
          {!dayEvents.length && <p>등록된 일정이 없어요.</p>}
        </aside>
      </div>
      <WorkspaceDialog
        open={!!draft}
        onOpenChange={(v) => {
          if (!v && !busy) setDraft(null);
        }}
        title="일정"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void persist();
          }}
        >
          {draft && (
            <fieldset className="calendarForm" disabled={busy || !editable}>
              <label>
                제목
                <input
                  value={draft.title}
                  onChange={(e) =>
                    setDraft({ ...draft, title: e.target.value })
                  }
                />
              </label>
              <label>
                날짜
                <input
                  type="date"
                  required
                  value={draft.date}
                  onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                />
              </label>
              <label>
                시간
                <input
                  type="time"
                  required
                  value={draft.time}
                  onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                />
              </label>
              <label>
                유형
                <select
                  value={draft.kind}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      kind: e.target.value as CalendarEvent['kind'],
                    })
                  }
                >
                  {Object.entries(eventKinds).map(([key, v]) => (
                    <option value={key} key={key}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                스페이스·대상
                {product ? (
                  <select
                    required
                    disabled={!!draft.version}
                    value={draft.spaceId ?? ''}
                    onChange={(e) =>
                      setDraft({ ...draft, spaceId: e.target.value })
                    }
                  >
                    <option value="">스페이스 선택</option>
                    {product.spaces.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={draft.space}
                    onChange={(e) =>
                      setDraft({ ...draft, space: e.target.value })
                    }
                  />
                )}
              </label>
              {error && <p role="alert">{error}</p>}
              <div>
                {events.some((e) => e.id === draft.id) && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void persist(true)}
                  >
                    삭제
                  </Button>
                )}
                <Button type="submit">{busy ? '저장 중…' : '저장'}</Button>
              </div>
            </fieldset>
          )}
          {!editable && <p>일정 작성자 또는 관리자만 수정할 수 있어요.</p>}
        </form>
      </WorkspaceDialog>
    </AppFrame>
  );
}
