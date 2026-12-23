'use client';
// 관계·모양 카드: 산점도(활동량×점수), 레이더(학습 습관) (shadcn chart + Recharts, ADR-20261212).
import type { ReactNode } from 'react';
import {
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui';
import { radarRows, splitTip } from '../utils/chartData';
import type { ScatterPoint } from '../utils/details';
import { niceMax, num, pearson } from '../utils/format';
import { ChartCard, EmptyNote, InfoIcon, Note, type Span } from './ChartCard';
import { C, chartBox, tick, tipContent } from './ChartFigure';

const scatterConfig = {
  y: { label: '평균 퀴즈 점수', color: 'var(--chart-1)' },
} satisfies ChartConfig;

/** 학습량과 성취도: ⓘ 아이콘 바로 옆에 "상관계수 r = … · {단위} N{세는 말}" */
export function ScatterCard({
  span,
  desc,
  note,
  points,
  xLabel,
  unit,
  counter = '개',
  label,
  dot,
  opacity,
  hover = true,
  loading,
}: {
  span: Span;
  desc: string;
  note: string;
  points: ScatterPoint[] | null;
  xLabel: string;
  unit: string;
  /** 개수 뒤에 붙는 말(학습자는 '명') */
  counter?: string;
  label: string;
  dot: number;
  opacity: number;
  hover?: boolean;
  loading?: ReactNode;
}) {
  const r = points ? pearson(points) : null;
  const stat = points?.length ? (
    <span className="text-[13px] text-secondary-foreground">
      상관계수 r ={' '}
      <b className="tabular-nums">{r == null ? '산출 불가' : r.toFixed(3)}</b> ·{' '}
      {unit} <b className="tabular-nums">{num(points.length)}</b>
      {counter}
    </span>
  ) : null;
  return (
    <ChartCard id="scatter" span={span} title="학습량과 성취도" desc={desc}>
      {!points ? (
        loading
      ) : !points.length ? (
        <EmptyNote>이 범위에는 점으로 그릴 기록이 없어요.</EmptyNote>
      ) : (
        <ScatterPlot
          points={points}
          label={label}
          xLabel={xLabel}
          dot={dot}
          opacity={opacity}
          hover={hover}
        />
      )}
      <p className="text-[13px] text-muted-foreground">
        <InfoIcon tip={note} />
        {stat}
      </p>
    </ChartCard>
  );
}

const radarConfig = {
  value: { label: '평균 점수', color: 'var(--chart-1)' },
} satisfies ChartConfig;

/** 레이더 눈금 숫자: 세로선 바로 오른쪽, 눈금선 바로 위(0은 그리지 않는다) */
function radiusTick(raw: unknown) {
  const {
    x = 0,
    y = 0,
    payload,
  } = raw as {
    x?: number | string;
    y?: number | string;
    payload?: { value?: number };
  };
  if (!payload?.value) return <g />;
  return (
    <text x={Number(x) + 4} y={Number(y) - 2} textAnchor="start" {...tick}>
      {payload.value}
    </text>
  );
}

/** 강의별 성취도(레이더): 트랙별 평균 퀴즈 점수. 기록이 없는 강의는 건너뛰고 잇는다 */
export function RadarCard({
  rows,
  desc,
  note,
}: {
  rows: { label: string; value: number | null; count: number }[];
  desc: string;
  note: string;
}) {
  const ok = rows.filter(
    (r): r is { label: string; value: number; count: number } =>
      r.value != null,
  );
  if (!ok.length)
    return (
      <ChartCard id="radar" span={5} title="강의별 성취도" desc={desc}>
        <EmptyNote>이 범위에는 퀴즈 기록이 없어요.</EmptyNote>
      </ChartCard>
    );
  const data = radarRows(rows);
  const lo = Math.min(...ok.map((r) => r.value)),
    hi = Math.max(...ok.map((r) => r.value));
  return (
    <ChartCard id="radar" span={5} title="강의별 성취도" desc={desc}>
      <ChartContainer
        config={radarConfig}
        className="mx-auto aspect-[5/4] w-full max-w-[500px]"
        aria-label={
          '강의별 평균 퀴즈 점수 (' +
          ok.map((r) => `${r.label} ${r.value.toFixed(1)}`).join(', ') +
          ')'
        }
      >
        <RadarChart data={data} outerRadius="72%" accessibilityLayer>
          <PolarGrid stroke={C.line} gridType="polygon" />
          <PolarAngleAxis
            dataKey="label"
            tick={tick}
            tickLine={false}
            tickSize={22}
          />
          <PolarRadiusAxis
            domain={[0, 100]}
            tickCount={5}
            angle={90}
            axisLine={false}
            tick={radiusTick}
          />
          <ChartTooltip cursor={false} content={tipContent} />
          <Radar
            dataKey="value"
            stroke="var(--color-value)"
            strokeWidth={1.75}
            fill="var(--color-value)"
            fillOpacity={ok.length > 2 ? 0.16 : 0}
            connectNulls
            dot={{
              r: 6,
              fill: 'var(--color-value)',
              stroke: C.card,
              strokeWidth: 2,
            }}
            isAnimationActive={false}
          />
        </RadarChart>
      </ChartContainer>
      <Note
        text={`0~100점 눈금이에요. 강의별 평균은 ${lo.toFixed(1)}~${hi.toFixed(1)}점이에요. ${note}`}
      />
    </ChartCard>
  );
}

/** 산점도 본체: 가로 = 활동량(0부터), 세로 = 점수(50~100, 50 아래는 바닥에) */
function ScatterPlot({
  points,
  label,
  xLabel,
  dot,
  opacity,
  hover,
}: {
  points: ScatterPoint[];
  label: string;
  xLabel: string;
  dot: number;
  opacity: number;
  hover: boolean;
}) {
  const xmax = niceMax(Math.max(1, ...points.map((p) => p.x)));
  const data = points.map((p) => ({
    x: p.x,
    y: p.y,
    tip: hover ? splitTip(p.tip) : null,
  }));
  // 좁은 화면(681px 미만)은 점이 많이 겹쳐(390px 120명 중 106명) 점을
  // 3px·흰 테두리 1px로 줄여 하나씩 보이게 한다(12/21 사용자 결정)
  const narrowDots =
    'max-[681px]:[&_.recharts-scatter_circle]:[r:3px] max-[681px]:[&_.recharts-scatter_circle]:[stroke-width:1px]';
  return (
    <ChartContainer
      config={scatterConfig}
      className={`${chartBox} ${narrowDots}`}
      style={{ minHeight: 280 }}
      aria-label={label}
    >
      <ScatterChart
        margin={{ top: 10, right: 12, bottom: 18, left: -8 }}
        accessibilityLayer
      >
        <CartesianGrid vertical={false} stroke={C.line} />
        <XAxis
          type="number"
          dataKey="x"
          domain={[0, xmax]}
          ticks={[0, 1, 2, 3, 4].map((k) => (xmax * k) / 4)}
          tickFormatter={num}
          tickLine={false}
          axisLine={false}
          tick={tick}
          label={{
            value: xLabel,
            position: 'insideBottom',
            offset: -14,
            ...tick,
          }}
        />
        <YAxis
          type="number"
          dataKey="y"
          domain={[points.some((p) => p.y < 50) ? 0 : 50, 100]}
          ticks={
            points.some((p) => p.y < 50)
              ? [0, 20, 40, 60, 80, 100]
              : [50, 60, 70, 80, 90, 100]
          }
          tickLine={false}
          axisLine={false}
          tick={tick}
          width={40}
        />
        {hover && <ChartTooltip cursor={false} content={tipContent} />}
        <Scatter
          data={data}
          isAnimationActive={false}
          shape={(props: { cx?: number; cy?: number }) => (
            <circle
              cx={props.cx}
              cy={props.cy}
              r={dot}
              fill="var(--color-y)"
              fillOpacity={opacity}
              stroke={C.card}
              strokeWidth={dot > 3 ? 2 : 0.5}
            />
          )}
        />
      </ScatterChart>
    </ChartContainer>
  );
}
