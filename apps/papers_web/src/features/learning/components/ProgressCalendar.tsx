'use client';
// 학습 진도 캘린더(한 달씩) + 날짜를 누르면 그날 학습한 학습자 패널(전체 보기만).
// HTML 유지(ADR-20261212 예외, 2026-12-15 사용자 결정): Recharts에 달력 형태가 없고
// 날짜 누르기·키보드 이동이 있다. 나중에 Recharts로 바꿀 후보다.
import { useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';
import { heatColor } from '../utils/charts';
import { num, type LearningCalendar } from '../utils/format';
import {
  ChartCard,
  EmptyNote,
  HoverTip,
  Legend,
  Note,
  Swatch,
} from './ChartCard';
import { DayPanel } from './DayPanel';

const hatch =
  'bg-[repeating-linear-gradient(135deg,var(--pb-surface-muted)_0_4px,var(--pb-border)_4px_5px)]';

export function ProgressCalendarCard({
  values,
  d0,
  cal,
  activeDays,
  desc,
  note,
  unit,
  what,
  tip,
  dayLearners,
  docked = true,
  onPickLearner,
}: {
  /** 선택 기간의 일별 값(d0부터) */
  values: number[];
  d0: number;
  cal: LearningCalendar;
  /** 전체 기간 일별 활동 학습자 수(0이면 수집된 로그 없음) */
  activeDays: readonly number[];
  desc: string;
  note?: string;
  unit: string;
  what: string;
  tip: (v: number, off: number) => string;
  /** 있으면 날짜를 눌러 그날 학습자 목록을 연다. null이면 아직 불러오는 중 */
  dayLearners?: (readonly [string, number, number][])[] | null;
  onPickLearner?: (id: string) => void;
  /** 날짜 패널을 카드 옆에 붙일 만큼 본문이 넓은지 */
  docked?: boolean;
}) {
  const months: {
    k: number;
    y: number;
    m: number;
    from: number;
    to: number;
  }[] = [];
  values.forEach((_, i) => {
    const d = cal.dateOf(d0 + i),
      k = d.getUTCFullYear() * 12 + d.getUTCMonth(),
      last = months.at(-1);
    if (last && last.k === k) last.to = i;
    else
      months.push({
        k,
        y: d.getUTCFullYear(),
        m: d.getUTCMonth() + 1,
        from: i,
        to: i,
      });
  });
  const [monthKey, setMonthKey] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const pickable = dayLearners !== undefined;
  if (!values.some((v) => v > 0))
    return (
      <ChartCard id="calendar" span={5} title="학습 진도 캘린더" desc={desc}>
        <EmptyNote>이 범위에는 학습 기록이 없어요.</EmptyNote>
      </ChartCard>
    );
  const cur = months.find((m) => m.k === monthKey) ?? months[0];
  const ci = months.indexOf(cur);
  const monthVals = values.slice(cur.from, cur.to + 1).filter((v) => v > 0);
  const max = Math.max(1, ...monthVals),
    min = monthVals.length ? Math.min(...monthVals) : 1;
  // 색 = 이 달 안에서 많은 순서(순위 비율)
  const rank = (v: number) =>
    monthVals.length > 1
      ? monthVals.filter((x) => x < v).length / (monthVals.length - 1)
      : 1;
  const lead = (cal.dateOf(d0 + cur.from).getUTCDay() + 6) % 7;
  const toggle = (off: number) => setPicked((p) => (p === off ? null : off));
  const shownPick =
    picked != null && picked >= d0 && picked < d0 + values.length
      ? picked
      : null;
  const nav =
    'grid size-8 place-items-center rounded-lg border border-border bg-card text-lg leading-none hover:bg-muted disabled:cursor-default disabled:opacity-35';
  return (
    <ChartCard
      id="calendar"
      span={5}
      title="학습 진도 캘린더"
      desc={desc}
      className="relative"
    >
      <div className="mx-auto w-full max-w-[420px]">
        <div
          role="group"
          aria-label="월 이동"
          className="flex items-center justify-between"
        >
          <button
            type="button"
            className={nav}
            disabled={ci === 0}
            onClick={() => setMonthKey(months[ci - 1].k)}
            aria-label="이전 달"
          >
            ‹
          </button>
          <b aria-live="polite" className="text-[15px] font-bold">
            {cur.y}년 {cur.m}월
          </b>
          <button
            type="button"
            className={nav}
            disabled={ci === months.length - 1}
            onClick={() => setMonthKey(months[ci + 1].k)}
            aria-label="다음 달"
          >
            ›
          </button>
        </div>
        <div aria-hidden className="mt-2.5 mb-1 grid grid-cols-7 gap-1">
          {['월', '화', '수', '목', '금', '토', '일'].map((d) => (
            <span key={d} className="text-center text-xs text-muted-foreground">
              {d}
            </span>
          ))}
        </div>
        <div
          role="img"
          aria-label={`${cur.y}년 ${cur.m}월 일별 ${what} 캘린더 · 이 달 하루 최대 ${num(max)}${unit}`}
          className="grid grid-cols-7 gap-1"
        >
          {Array.from({ length: lead }, (_, i) => (
            <span key={'b' + i} />
          ))}
          {values.slice(cur.from, cur.to + 1).map((v, j) => {
            const off = d0 + cur.from + j,
              gap = activeDays[off] === 0,
              h = rank(v),
              canPick = pickable && v > 0 && !gap,
              // 칸 색 단계별로 흰 글자 대비가 검은 글자보다 커지는 곳이
              // 순위 65% 근처라 그 위만 흰 글자로 쓴다(12/21 사용자 결정)
              onDark = h > 0.65 && v > 0 && !gap;
            return (
              <HoverTip
                key={off}
                tip={`${cal.dayWithWeekday(off)} · ${gap ? '수집된 로그 없음' : v ? tip(v, off) + (canPick ? ' · 누르면 학습자 목록' : '') : '학습 기록 없음'}`}
              >
                <span
                  {...(canPick
                    ? {
                        role: 'button',
                        tabIndex: 0,
                        'aria-pressed': shownPick === off,
                        onClick: () => toggle(off),
                        onKeyDown: (e: KeyboardEvent) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggle(off);
                          }
                        },
                      }
                    : {})}
                  className={cn(
                    'relative grid aspect-square place-items-center rounded-[6px]',
                    gap ? hatch : !v && 'bg-muted',
                    onDark && 'text-white',
                    canPick && 'cursor-pointer',
                    shownPick === off &&
                      'outline-2 outline-offset-1 outline-foreground',
                  )}
                  style={
                    !gap && v
                      ? { background: heatColor(14 + 78 * h, 1) }
                      : undefined
                  }
                >
                  {/* 본문 레이아웃이 <small>을 회색으로 덮어써서(진한 칸에서
                      안 보임) 색 칸의 날짜는 값 글자와 같은 색으로 우선
                      지정한다(12/21 사용자 결정) */}
                  <small
                    className={cn(
                      'absolute top-[3px] left-[5px] text-[10px] leading-none',
                      onDark
                        ? 'text-white/80!'
                        : v > 0 && !gap
                          ? 'text-foreground/80!'
                          : 'text-muted-foreground',
                    )}
                  >
                    {cal.dateOf(off).getUTCDate()}
                  </small>
                  {!gap && v > 0 && (
                    <em className="text-[13px] font-semibold not-italic tabular-nums">
                      {num(v)}
                    </em>
                  )}
                </span>
              </HoverTip>
            );
          })}
        </div>
        <Legend className="mt-3">
          <span className="inline-flex items-center gap-[3px]">
            적음
            {[0, 0.33, 0.66, 1].map((x) => (
              <Swatch
                key={x}
                className="m-0"
                style={{ background: heatColor(14 + 78 * x, 1) }}
              />
            ))}
            많음 (색 = 이 달 안에서 많은 순서 · 하루 {num(min)}~{num(max)}
            {unit})
          </span>
          <span>
            <Swatch className={cn(hatch, 'border border-border')} />
            수집된 로그 없음
          </span>
        </Legend>
      </div>
      {note && <Note text={note} />}
      {pickable && shownPick != null && (
        <DayPanel
          day={shownPick}
          cal={cal}
          list={dayLearners ? dayLearners[shownPick] : null}
          docked={docked}
          onClose={() => setPicked(null)}
          onPickLearner={(id) => {
            setPicked(null);
            onPickLearner?.(id);
          }}
        />
      )}
    </ChartCard>
  );
}
