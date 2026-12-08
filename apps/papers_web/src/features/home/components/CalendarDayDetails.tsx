'use client';
import { homeClassNames } from "@/features/home/components/homeStyles";

import { eventKinds } from '@/features/home/utils/calendarData';
import type { CalendarState } from '../hooks/useCalendar';
export function CalendarDayDetails(model: CalendarState) {
 const { selected, setDraft, setError, dayEvents } = model;
 return (
        <aside className={homeClassNames("calendarDetails")}>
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
 );
}
