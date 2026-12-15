'use client';
// 시간 흐름 차트: 퀴즈 점수 추이, 학습 활동량 (shadcn chart + Recharts, ADR-20261212).
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  ReferenceArea,
  ReferenceLine,
  Scatter,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui';
import { scoreRows, splitTip } from '../utils/chartData';
import { activityBuckets, type ActivityUnit } from '../utils/charts';
import type { ScorePoint } from '../utils/details';
import {
  niceMax,
  num,
  shortDate,
  type LearningCalendar,
} from '../utils/format';
import { C, chartBox, strongTick, tick, tipContent } from './ChartFigure';

const scoreConfig = {
  line: { label: '점수', color: 'var(--chart-1)' },
} satisfies ChartConfig;

/** 날짜(가로) × 점수(세로, 50~100). 선택 기간 밖 점은 회색. brk면 하루 넘게 비면 선을 끊는다 */
export function ScoreChart({
  points,
  avg,
  from,
  to,
  cal,
  label,
  dot = 5,
  brk = false,
}: {
  points: ScorePoint[];
  avg: number;
  from: number;
  to: number;
  cal: LearningCalendar;
  label: string;
  dot?: number;
  brk?: boolean;
}) {
  const days = cal.days - 1;
  // 50점 아래는 바닥에 붙여 그린다(툴팁은 실제 점수)
  const floor = (v: number | null) => (v == null ? null : Math.max(50, v));
  const data = scoreRows(points, brk).map((r) => ({
    ...r,
    v: floor(r.v),
    line: floor(r.line),
  }));
  const dots = data.filter((r) => r.v != null);
  return (
    <ChartContainer
      config={scoreConfig}
      className={chartBox}
      style={{ minHeight: 240 }}
      aria-label={label}
    >
      <ComposedChart
        data={data}
        margin={{ top: 24, right: 10, bottom: 0, left: -8 }}
        accessibilityLayer
      >
        <CartesianGrid vertical={false} stroke={C.line} />
        <XAxis
          type="number"
          dataKey="d"
          domain={[0, days]}
          ticks={cal.weeks.map((_, i) => i * 7)}
          tickFormatter={(d: number) =>
            shortDate(cal.weeks[Math.round(d / 7)]?.start ?? '')
          }
          tickLine={false}
          axisLine={false}
          tick={tick}
          minTickGap={6}
        />
        <YAxis
          domain={[50, 100]}
          ticks={[50, 60, 70, 80, 90, 100]}
          tickLine={false}
          axisLine={false}
          tick={tick}
          width={40}
        />
        {(from > 0 || to < cal.lastWeek) && (
          <ReferenceArea
            x1={from * 7}
            x2={Math.min(days, to * 7 + 7)}
            fill={C.brand}
            fillOpacity={0.05}
          />
        )}
        <ReferenceLine
          y={avg}
          stroke={C.ink}
          strokeDasharray="4 4"
          strokeOpacity={0.45}
          label={{
            value: `전체 평균 ${avg.toFixed(1)}`,
            position: 'insideTopRight',
            offset: 8,
            fill: C.ink2,
            fontSize: 14,
            fontWeight: 700,
          }}
        />
        <ChartTooltip cursor={false} content={tipContent} />
        <Line
          dataKey="line"
          type="linear"
          stroke="var(--color-line)"
          strokeWidth={brk ? 1.75 : 1.5}
          strokeOpacity={brk ? 0.6 : 0.35}
          dot={false}
          activeDot={false}
          connectNulls={false}
          isAnimationActive={false}
        />
        <Scatter
          data={dots}
          dataKey="v"
          isAnimationActive={false}
          shape={(props: {
            cx?: number;
            cy?: number;
            payload?: (typeof dots)[number];
          }) => (
            <circle
              cx={props.cx}
              cy={props.cy}
              r={dot}
              fill={props.payload?.in ? C.brand : C.quiet}
              stroke={C.card}
              strokeWidth={dot < 5 ? 1 : 2}
            />
          )}
        />
      </ComposedChart>
    </ChartContainer>
  );
}

const activityConfig = {
  v: { label: '이벤트', color: 'var(--chart-1)' },
} satisfies ChartConfig;

/** 학습 활동량: 일별은 영역 선, 주·월별은 막대(일부 날짜만 있는 구간은 연한 색) */
export function ActivityChart({
  unit,
  values,
  d0,
  cal,
}: {
  unit: ActivityUnit;
  values: number[];
  d0: number;
  cal: LearningCalendar;
}) {
  const data = activityBuckets(unit, values, d0, cal).map((b) => ({
    ...b,
    tip: splitTip(b.tip),
  }));
  const peak = Math.max(0, ...data.map((b) => b.v));
  const top = niceMax(Math.max(1, peak) / 4) * 4;
  const yTicks = [0, 1, 2, 3, 4].map((k) => (top * k) / 4);
  const unitName = { day: '일별', week: '주별', month: '월별' }[unit];
  const yAxis = (
    <YAxis
      domain={[0, top]}
      ticks={yTicks}
      tickFormatter={num}
      tickLine={false}
      axisLine={false}
      tick={tick}
      width={46}
    />
  );
  const grid = <CartesianGrid vertical={false} stroke={C.line} />;
  const common = {
    config: activityConfig,
    className: chartBox,
    style: { minHeight: 240 },
    'aria-label': `${unitName} 이벤트 건수 추이 · 최대 ${num(peak)}건`,
  };
  if (unit === 'day')
    return (
      <ChartContainer {...common}>
        <AreaChart
          data={data}
          margin={{ top: 18, right: 14, bottom: 0, left: -6 }}
          accessibilityLayer
        >
          {grid}
          <XAxis
            dataKey="label"
            ticks={data
              .filter((_, i) => i === 0 || (d0 + i) % 7 === 0)
              .map((b) => b.label)}
            tickLine={false}
            axisLine={false}
            tick={tick}
            minTickGap={6}
          />
          {yAxis}
          <ChartTooltip cursor={{ stroke: C.line }} content={tipContent} />
          <Area
            dataKey="v"
            type="linear"
            stroke="var(--color-v)"
            strokeWidth={2}
            fill="var(--color-v)"
            fillOpacity={0.12}
            dot={{
              r: 3,
              fill: 'var(--color-v)',
              stroke: C.card,
              strokeWidth: 1.5,
            }}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ChartContainer>
    );
  return (
    <ChartContainer {...common}>
      <BarChart
        data={data}
        margin={{ top: 22, right: 14, bottom: 0, left: -6 }}
        accessibilityLayer
      >
        {grid}
        <XAxis
          dataKey="label"
          interval={0}
          tickLine={false}
          axisLine={false}
          height={unit === 'week' ? 40 : 24}
          tick={(raw: unknown) => {
            const props = raw as {
              x?: number | string;
              y?: number | string;
              payload?: { index?: number };
            };
            const b = data[props.payload?.index ?? 0];
            return (
              <g transform={`translate(${props.x},${props.y})`}>
                <text dy={12} textAnchor="middle" style={strongTick}>
                  {b?.label}
                </text>
                {b?.sub && (
                  <text dy={28} textAnchor="middle" style={tick}>
                    {b.sub}
                  </text>
                )}
              </g>
            );
          }}
        />
        {yAxis}
        <ChartTooltip cursor={{ fill: C.soft }} content={tipContent} />
        <Bar
          dataKey="v"
          radius={[4, 4, 0, 0]}
          maxBarSize={72}
          isAnimationActive={false}
        >
          {data.map((b, i) => (
            <Cell
              key={i}
              fill={
                b.part
                  ? `color-mix(in oklab, var(--color-v) 45%, ${C.card})`
                  : 'var(--color-v)'
              }
            />
          ))}
          <LabelList
            dataKey="v"
            position="top"
            offset={6}
            formatter={(v: unknown) => num(Number(v))}
            style={strongTick}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
