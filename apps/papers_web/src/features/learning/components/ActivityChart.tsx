'use client';
// 학습 활동량 차트 (shadcn chart + Recharts, ADR-20261212).
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui';
import { splitTip } from '../utils/chartData';
import { activityBuckets, type ActivityUnit } from '../utils/charts';
import { niceMax, num, type LearningCalendar } from '../utils/format';
import { C, chartBox, strongTick, tick, tipContent } from './ChartFigure';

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
