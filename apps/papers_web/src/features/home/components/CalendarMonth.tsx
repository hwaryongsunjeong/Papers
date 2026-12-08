'use client';
import { homeClassNames } from "@/features/home/components/homeStyles";

import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';

import { Button } from '@/components/ui';
import { dateKey, eventKinds, monthDays } from '@/features/home/utils/calendarData';
import type { CalendarState } from '../hooks/useCalendar';
export function CalendarMonth(model: CalendarState) {
 const { product, month, setMonth, selected, select, filters, setFilters, setDraft, setError, shown, today } = model;
 return (
        <section className={homeClassNames("calendarMain")}>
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
                  className={homeClassNames("calendarFilter")}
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
          <div className={homeClassNames("calendarWeekdays")}>
            {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className={homeClassNames("calendarGrid")}>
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
 );
}
