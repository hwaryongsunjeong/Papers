'use client';
import { CalendarLoadState } from './CalendarLoadState';
import { occursOn } from '../utils/calendarLayout';
import { useCalendarEvents } from '@/features/home/hooks/useCalendarEvents';
import { homeClassNames } from '@/features/home/components/homeStyles';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import {
  dateKey,
  eventKinds,
  monthDays,
} from '@/features/home/utils/calendarData';

export function MonthCalendar({ sample = false }: { sample?: boolean }) {
  const [month, setMonth] = useState(() =>
    sample ? new Date(2026, 11, 1) : new Date(),
  );
  const source = useCalendarEvents(sample, month);
  const { events } = source;

  const today = sample ? '2026-12-02' : dateKey(new Date());
  return (
    <section className={homeClassNames('homeMonth')}>
      <CalendarLoadState {...source} />
      <header>
        <button
          aria-label="이전 달"
          onClick={() =>
            setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
          }
        >
          <ChevronLeft size={16} />
        </button>
        <Link href={'/calendar' + (sample ? '?preview=1' : '')}>
          {month.getFullYear()}년 {month.getMonth() + 1}월
        </Link>
        <button
          aria-label="다음 달"
          onClick={() =>
            setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
          }
        >
          <ChevronRight size={16} />
        </button>
      </header>
      <div className={homeClassNames('monthWeekdays')}>
        {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className={homeClassNames('monthDays')}>
        {monthDays(month).map((d) => (
          <Link
            key={dateKey(d)}
            href={'/calendar?date=' + dateKey(d) + (sample ? '&preview=1' : '')}
            className={
              (d.getMonth() !== month.getMonth() ? 'outside ' : '') +
              (dateKey(d) === today ? 'today' : '')
            }
          >
            <span>{d.getDate()}</span>
            <i>
              {[
                ...new Set(
                  events
                    .filter((e) => occursOn(e, dateKey(d)))
                    .map((e) => e.kind),
                ),
              ].map((kind) => (
                <b key={kind} style={{ background: eventKinds[kind].color }} />
              ))}
            </i>
          </Link>
        ))}
      </div>
    </section>
  );
}
