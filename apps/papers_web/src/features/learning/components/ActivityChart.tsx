'use client';
// 학습 활동량 차트 (shadcn chart + Recharts, ADR-20261212).
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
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

/** 학습 활동량: 일·주·월 모두 영역 선(일부 날짜만 있는 구간은 속이 빈 점) */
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
      // 주별·월별의 "1,000"·"4,000"이 왼쪽에서 잘려 차트 왼쪽 여백(-6→0)과
      // 함께 넓혀 다섯 자리("10,000")까지 들어가게 한다(12/21 사용자 결정)
      width={54}
    />
  );
  const grid = <CartesianGrid vertical={false} stroke={C.line} />;
  const common = {
    config: activityConfig,
    className: chartBox,
    style: { minHeight: 240 },
    'aria-label': `${unitName} 이벤트 건수 추이 · 최대 ${num(peak)}건`,
  };
  // 일·주·월 모두 같은 영역 선으로 그린다(12/17 사용자 결정, 전엔 주·월 막대).
  // 일부 날짜만 있는 구간(*)은 속이 빈 점으로 표시한다
  const dot = (raw: unknown) => {
    const p = raw as { cx?: number; cy?: number; index?: number };
    if (p.cx === undefined || p.cy === undefined) return <g key={p.index} />;
    const part = data[p.index ?? 0]?.part;
    return (
      <circle
        key={p.index}
        cx={p.cx}
        cy={p.cy}
        r={3}
        fill={part ? C.card : 'var(--color-v)'}
        stroke={part ? 'var(--color-v)' : C.card}
        strokeWidth={1.5}
      />
    );
  };
  const xAxis =
    unit === 'day' ? (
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
    ) : (
      <XAxis
        dataKey="label"
        interval={data.length > 10 ? Math.ceil(data.length / 6) - 1 : 0}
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
    );
  return (
    <ChartContainer {...common}>
      <AreaChart
        data={data}
        margin={{ top: 18, right: 14, bottom: 0, left: 0 }}
        accessibilityLayer
      >
        {grid}
        {xAxis}
        {yAxis}
        <ChartTooltip cursor={{ stroke: C.line }} content={tipContent} />
        <Area
          dataKey="v"
          type="linear"
          stroke="var(--color-v)"
          strokeWidth={2}
          fill="var(--color-v)"
          fillOpacity={0.12}
          dot={dot}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}
