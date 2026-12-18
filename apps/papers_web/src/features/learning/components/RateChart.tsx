'use client';
// 주차별 완료율 추이(누적 시작 대비 완료) (shadcn chart + Recharts, ADR-20261212).
import {
  Area,
  CartesianGrid,
  ComposedChart,
  LabelList,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui';
import { rateRows } from '../utils/chartData';
import { niceMax, pct, type LearningCalendar } from '../utils/format';
import { C, chartBox, strongTick, tick, tipContent } from './ChartFigure';

const rateConfig = {
  rate: { label: '완료율', color: 'var(--chart-1)' },
} satisfies ChartConfig;

/** 주차별 완료율 선. 시작 조합이 없는 주에서 끊기고, 일부 날짜만 있는 주는 속이 빈 점 */
export function RateChart({
  pairs,
  done,
  from,
  cal,
}: {
  pairs: number[];
  done: number[];
  from: number;
  cal: LearningCalendar;
}) {
  const data = rateRows(pairs, done, from, cal);
  const peak = Math.max(0, ...data.map((r) => r.rate ?? 0));
  const top = (niceMax((Math.max(0.004, peak) * 100) / 4) * 4) / 100;
  return (
    <ChartContainer
      config={rateConfig}
      className={chartBox}
      style={{ minHeight: 240 }}
      aria-label={`주차별 완료율 추이 · 최고 ${pct(peak, 1)}`}
    >
      <ComposedChart
        data={data}
        margin={{ top: 26, right: 24, bottom: 0, left: -6 }}
        accessibilityLayer
      >
        <CartesianGrid vertical={false} stroke={C.line} />
        <XAxis
          dataKey="label"
          interval={0}
          height={40}
          // 첫 점 값 글자가 세로축 글자와 겹치지 않게 양 끝을 들인다(12/18)
          padding={{ left: 24, right: 8 }}
          tickLine={false}
          axisLine={false}
          tick={(raw: unknown) => {
            const props = raw as {
              x?: number | string;
              y?: number | string;
              payload?: { index?: number };
            };
            const r = data[props.payload?.index ?? 0];
            return (
              <g transform={`translate(${props.x},${props.y})`}>
                <text dy={12} textAnchor="middle" style={strongTick}>
                  {r?.label}
                </text>
                <text dy={28} textAnchor="middle" style={tick}>
                  {r?.sub}
                </text>
              </g>
            );
          }}
        />
        <YAxis
          domain={[0, top]}
          ticks={[0, 1, 2, 3, 4].map((k) => (top * k) / 4)}
          tickFormatter={(v: number) => pct(v, top < 0.04 ? 1 : 0)}
          tickLine={false}
          axisLine={false}
          tick={tick}
          width={46}
        />
        <ChartTooltip cursor={{ stroke: C.line }} content={tipContent} />
        <Area
          dataKey="rate"
          type="linear"
          stroke="var(--color-rate)"
          strokeWidth={2}
          fill="var(--color-rate)"
          fillOpacity={0.12}
          connectNulls={false}
          isAnimationActive={false}
          activeDot={{ r: 6 }}
          dot={(props: {
            cx?: number;
            cy?: number;
            index?: number;
            payload?: (typeof data)[number];
          }) =>
            props.payload?.rate == null ? (
              <g key={props.index} />
            ) : (
              <circle
                key={props.index}
                cx={props.cx}
                cy={props.cy}
                r={4}
                fill={props.payload.part ? C.card : 'var(--color-rate)'}
                stroke="var(--color-rate)"
                strokeWidth={2}
              />
            )
          }
        >
          <LabelList
            dataKey="rate"
            position="top"
            offset={10}
            formatter={(v: unknown) => (v == null ? '' : pct(Number(v), 1))}
            style={strongTick}
          />
        </Area>
      </ComposedChart>
    </ChartContainer>
  );
}
