import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { heatTone } from '../utils/charts';
import { num, pct } from '../utils/format';
import type { LiveActivityData } from '../utils/live-activity';
import { ChartCard, HoverTip } from './ChartCard';

const weekdays = ['월', '화', '수', '목', '금', '토', '일'];
const nav =
  'grid size-7 place-items-center rounded-md border border-border bg-card hover:bg-muted disabled:opacity-35';
const standardColumns =
  'grid grid-cols-[minmax(0,2.8fr)_repeat(7,minmax(0,1fr))_minmax(0,1.4fr)] items-center gap-1 @max-[420px]:gap-0.5';

export function ActivityHeatmap({
  summary: s,
  labels,
}: {
  summary: LiveActivityData;
  labels: string[];
}) {
  const [page, setPage] = useState(0);
  const single = labels.length === 1;
  const rows = single
    ? s.eventDays
    : s.trackDays.map((r, i) => ({ ...r, label: labels[i] }));
  const pages = Math.max(1, Math.ceil(rows.length / 9));
  const pageSize = Math.ceil(rows.length / pages);
  const current = Math.min(page, pages - 1);
  const shown = rows.slice(current * pageSize, (current + 1) * pageSize);
  // A shared scale keeps the same activity count the same colour on every page.
  const levels = [...new Set(rows.flatMap((r) => r.days).filter(Boolean))].sort(
    (a, b) => a - b,
  );
  const tones = new Map(
    levels.map((v, i) => [
      v,
      heatTone(levels.length === 1 ? 1 : i / (levels.length - 1)),
    ]),
  );
  const transpose = rows.length < 5;
  const columns = transpose ? 'grid items-center gap-2' : standardColumns;
  const style = transpose
    ? { gridTemplateColumns: `3rem repeat(${rows.length},minmax(0,1fr)) 3rem` }
    : undefined;
  const totals = weekdays.map((_, i) =>
    rows.reduce((n, r) => n + r.days[i], 0),
  );
  const headings = transpose ? rows.map((r) => r.label) : weekdays;
  const matrix = transpose
    ? weekdays.map((label, i) => ({
        label: label + '요일',
        value: totals[i],
        days: rows.map((r) => r.days[i]),
      }))
    : shown;
  const busiest = totals.indexOf(Math.max(...totals));
  const total = s.totals.logs;
  return (
    <ChartCard
      id="treemap"
      span={7}
      title={single ? '요일별 학습 활동' : '강의별 활동 비중'}
      desc={
        <span
          className="flex items-center gap-1"
          title={single ? labels[0] : undefined}
        >
          <span className="max-w-[min(44vw,14rem)] truncate">
            {single ? labels[0] : `강의 ${num(rows.length)}개`}
          </span>{' '}
          · 총 {num(total)}건
        </span>
      }
      action={
        pages > 1 ? (
          <div className="flex items-center gap-2 text-xs tabular-nums">
            <button
              type="button"
              className={nav}
              aria-label={single ? '이전 활동' : '이전 강의'}
              disabled={!current}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft size={14} />
            </button>
            <span aria-live="polite">
              {current + 1} / {pages}
            </span>
            <button
              type="button"
              className={nav}
              aria-label={single ? '다음 활동' : '다음 강의'}
              disabled={current + 1 === pages}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="@container flex min-w-0 flex-1 flex-col gap-3 text-xs tabular-nums">
        <div
          style={style}
          className={columns + ' text-center text-muted-foreground'}
        >
          <span className="text-left">
            {transpose ? '요일' : single ? '활동 유형' : '강의명'}
          </span>
          {headings.map((d, i) => (
            <span key={i} title={d} className="truncate">
              {d}
            </span>
          ))}
          <span className="text-right">비중</span>
        </div>
        <div className="grid min-h-0 flex-1 auto-rows-fr gap-1.5">
          {matrix.map(({ label, days, value }, i) => (
            <div style={style} className={columns + ' min-h-7'} key={i}>
              <HoverTip tip={`${label} · ${num(value)}건`}>
                <span tabIndex={0} className="truncate pr-1 font-medium">
                  {label}
                </span>
              </HoverTip>
              {days.map((v, j) => {
                const tip = `${label} · ${headings[j]}${transpose ? '' : '요일'} · ${num(v)}건`;
                return (
                  <HoverTip key={j} tip={tip}>
                    <span
                      aria-label={tip}
                      className="grid h-full min-w-0 place-items-center rounded-[5px] bg-muted/70 text-[11px] font-medium hover:ring-1 hover:ring-primary"
                      style={tones.get(v)}
                    >
                      <span
                        className={
                          transpose ? '' : 'hidden @min-[500px]:inline'
                        }
                      >
                        {v ? num(v) : '–'}
                      </span>
                    </span>
                  </HoverTip>
                );
              })}
              <span className="text-right font-semibold @max-[400px]:text-[10px]">
                {value / total < 0.001 ? '<0.1%' : pct(value / total)}
              </span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-muted-foreground">
          <span>
            최다 활동 ·{' '}
            <b className="text-foreground">
              {weekdays[busiest]}요일 {num(totals[busiest])}건
            </b>
          </span>
          <span className="flex items-center gap-1">
            적음{' '}
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <i key={v} className="size-2.5 rounded-sm" style={heatTone(v)} />
            ))}{' '}
            많음
          </span>
        </div>
      </div>
    </ChartCard>
  );
}
