'use client';
import { CalendarDays, Clock3, MapPin, Plus } from 'lucide-react';
import { useToolPanel } from '../hooks/useToolPanel';
import { useCalendarEvents } from '../hooks/useCalendarEvents';
import { dateKey } from '../utils/calendarData';
import { occursOn } from '../utils/calendarLayout';
import { omokScheduleLine } from '../utils/todayBrief';

/** 배너가 길어지지 않도록 일정은 2개까지만 보여 주고 나머지는 "외 N개"로 알린다. */
const shownCount = 2;

/** 홈 상단 배너: 오목이가 오늘 일정을 말풍선으로 알려 준다. */
export function HomeOmokBriefing({ name }: { name: string }) {
  const { events, product } = useCalendarEvents(false);
  const panel = useToolPanel();
  const today = dateKey(new Date());
  const todayEvents = (
    product
      ? events.filter((e) => e.authorId === product.account.user?.id)
      : events
  )
    .filter((e) => occursOn(e, today))
    .sort((a, b) =>
      a.allDay === b.allDay ? a.time.localeCompare(b.time) : a.allDay ? -1 : 1,
    );
  const openCalendar = () => panel?.show('calendar');
  return (
    <section
      aria-label="오목이의 오늘 일정 브리핑"
      className="relative isolate flex items-start gap-4 overflow-hidden rounded-2xl bg-[#fbf3ea] p-5 @min-[600px]/desks:gap-5 @min-[600px]/desks:p-6"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-16 -right-10 -z-10 size-56 rounded-full bg-[#f6e3dc]"
      />
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-20 right-32 -z-10 size-40 rounded-full bg-[#f8ebe2]"
      />
      <div className="flex shrink-0 flex-col items-center gap-1.5">
        <span
          aria-hidden
          className="block size-14 rounded-full shadow-[0_6px_18px_#7a1f2e1f] ring-4 ring-white [background:#faf6f0_url('/images/omok-profile.webp')_center_/_cover] @min-[600px]/desks:size-18"
        />
        <span className="text-[11px] font-semibold text-[#9a6b5f]">오목이</span>
      </div>
      <div className="relative min-w-0 flex-1 rounded-2xl rounded-tl-md bg-white p-4 shadow-[0_8px_24px_#7a1f2e0d] @min-[600px]/desks:p-5">
        <span
          aria-hidden
          className="absolute top-4 -left-1.5 size-3 rotate-45 rounded-[2px] bg-white"
        />
        <p className="m-0 text-xs font-medium text-[#9a6b5f]">
          {name}님, 오목이가 오늘 일정을 챙겨 왔어요
        </p>
        <h2 className="mt-1 mb-0 text-lg font-bold tracking-tight @min-[600px]/desks:text-xl">
          {omokScheduleLine(todayEvents.length)}
        </h2>
        {todayEvents.length > 0 && (
          <ul className="m-0 mt-3 grid list-none gap-1.5 p-0">
            {todayEvents.slice(0, shownCount).map((event) => (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={openCalendar}
                  className="flex w-full items-center gap-3 rounded-xl bg-[#faf7f5] px-3 py-2.5 text-left transition-colors hover:bg-[#f6efeb] focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#f6e8ec] px-2 py-0.5 text-[11px] font-semibold text-primary tabular-nums">
                    <Clock3 size={11} />
                    {event.allDay ? '종일' : event.time}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {event.title}
                  </span>
                  {event.location && (
                    <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground @min-[600px]/desks:inline-flex">
                      <MapPin size={12} />
                      {event.location}
                    </span>
                  )}
                </button>
              </li>
            ))}
            {todayEvents.length > shownCount && (
              <li>
                <button
                  type="button"
                  onClick={openCalendar}
                  className="w-full rounded-xl px-3 py-1.5 text-left text-xs font-medium text-[#9a6b5f] transition-colors hover:bg-[#faf7f5] focus-visible:outline-2 focus-visible:outline-primary"
                >
                  외 {todayEvents.length - shownCount}개 일정이 더 있어요
                </button>
              </li>
            )}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCalendar}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {todayEvents.length ? (
              <CalendarDays size={13} />
            ) : (
              <Plus size={13} />
            )}
            {todayEvents.length ? '캘린더에서 보기' : '일정 등록하기'}
          </button>
        </div>
      </div>
    </section>
  );
}
