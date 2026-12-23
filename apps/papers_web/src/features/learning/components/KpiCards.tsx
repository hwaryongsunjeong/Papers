'use client';
import { Area, AreaChart, YAxis } from 'recharts';
import { ChartContainer, type ChartConfig } from '@/components/ui';
import { cn } from '@/lib/utils';
import { sparkRows } from '../utils/chartData';
import type { Delta, Insight, Kpi } from '../utils/overview';
import { cardBox } from './ChartCard';

const sparkConfig = {
  v: { label: '추이', color: 'var(--chart-1)' },
} satisfies ChartConfig;

/** KPI 카드의 작은 추이선(축 없음). 빈 값은 건너뛰고 잇는다 */
function Sparkline({
  values,
  label,
}: {
  values: (number | null)[];
  label: string;
}) {
  const data = sparkRows(values);
  if (!data.length) return null;
  return (
    <ChartContainer
      config={sparkConfig}
      className="col-start-2 row-span-2 row-start-2 aspect-auto h-10 w-[88px] self-end"
      initialDimension={{ width: 88, height: 40 }}
      aria-label={label}
      role="img"
    >
      <AreaChart data={data} margin={{ top: 6, right: 1, bottom: 0, left: 1 }}>
        <YAxis hide domain={['dataMin', 'dataMax']} />
        <Area
          dataKey="v"
          type="linear"
          stroke="var(--color-v)"
          strokeWidth={1.75}
          strokeLinejoin="round"
          fill="var(--color-v)"
          fillOpacity={0.08}
          baseValue="dataMin"
          connectNulls
          dot={false}
          activeDot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}

export function DeltaBadge({ delta }: { delta: Delta | null }) {
  if (!delta) return null;
  return (
    <span
      className={cn(
        'inline-flex h-[22px] items-center gap-1 rounded-md bg-muted px-[7px] text-xs font-semibold whitespace-nowrap text-secondary-foreground',
        delta.tone === 'up' && 'bg-(--pb-performance-bg) text-(--pb-success)',
        delta.tone === 'down' && 'bg-(--pb-rejected-bg) text-(--pb-warning)',
      )}
    >
      {delta.text}
    </span>
  );
}

/** 지표 띠 i번째 칸의 구분선(1칸: 위, 2칸: 오른쪽 칸 왼쪽·아래 줄 위, 4칸: 왼쪽) */
export function kpiCellBorders(i: number) {
  return cn(
    i > 0 && 'border-t border-border/70',
    // 위 구분선은 2칸 배치의 첫 줄(1번 칸)에서만 없앤다. 3번 칸은 아래 줄이라 남긴다
    i === 1 && '@min-[520px]/learning:border-t-0',
    i % 2 === 1 && '@min-[520px]/learning:border-l',
    i === 2 &&
      '@min-[800px]/learning:border-t-0 @min-[800px]/learning:border-l',
    i === 3 && '@min-[800px]/learning:border-t-0',
  );
}

/** 요약 지표 띠: 강좌 로그 StatStrip처럼 테두리 하나에 칸을 나눠 담는다(1 → 2 → 4칸) */
export function KpiRow({ kpis }: { kpis: Kpi[] }) {
  return (
    <div
      className={cn(
        cardBox,
        'grid grid-cols-1 overflow-hidden @min-[520px]/learning:grid-cols-2 @min-[800px]/learning:grid-cols-4',
      )}
    >
      {kpis.map((k, i) => (
        <article
          key={k.label}
          className={cn(
            'grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-0.5 px-5 py-4',
            kpiCellBorders(i),
          )}
        >
          <h3 className="col-span-full text-[13px] font-medium text-muted-foreground">
            {k.label}
          </h3>
          <p className="mt-1.5 flex items-baseline gap-1">
            <strong className="text-[26px] leading-none font-bold tracking-[-0.02em] tabular-nums">
              {k.value}
            </strong>
            <span className="text-[13px] text-muted-foreground">{k.unit}</span>
          </p>
          <Sparkline values={k.spark} label={k.sparkLabel} />
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <DeltaBadge delta={k.delta} />
            <span>{k.foot}</span>
          </div>
        </article>
      ))}
    </div>
  );
}

/** 핵심 발견 3칸(전체 기간) */
export function InsightStrip({
  insights,
  label,
  periodLabel = '전체 기간',
}: {
  insights: Insight[];
  periodLabel?: string;
  label: string;
}) {
  return (
    <div
      aria-label={label}
      className="grid grid-cols-1 gap-3.5 @min-[760px]/learning:grid-cols-3 @min-[760px]/learning:gap-0"
    >
      {insights.map((s, i) => (
        <article
          key={s.label}
          className={cn(
            'grid content-start gap-1',
            i > 0 &&
              'border-t border-border pt-3.5 @min-[760px]/learning:border-t-0 @min-[760px]/learning:border-l @min-[760px]/learning:pt-0.5',
            '@min-[760px]/learning:px-5 @min-[760px]/learning:first:pl-0',
          )}
        >
          <small className="text-xs font-semibold text-muted-foreground">
            {s.label} · {periodLabel}
          </small>
          <b className="mb-2 text-base leading-[1.35] font-semibold tracking-[-0.01em]">
            {s.lead}
            <em className="text-primary not-italic">{s.em}</em>
            {s.tail}
          </b>
          <span className="text-[13px] text-muted-foreground">{s.detail}</span>
        </article>
      ))}
    </div>
  );
}
