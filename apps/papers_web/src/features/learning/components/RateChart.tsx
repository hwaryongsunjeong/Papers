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
import { cn } from '@/lib/utils';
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
  // 차트가 좁으면(440px 미만) 값 글자가 서로 겹쳐서 처음·마지막·최고값만
  // 남기고 나머지는 툴팁으로 본다(12/18 사용자 결정)
  // 최고값이 처음·마지막 점 바로 옆이면 좁은 차트에서 최고값 글자를
  // 글자 높이만큼 더 올려 겹치지 않게 한다(12/18 사용자 결정)
  const shown = data.flatMap((r, i) => (r.rate == null ? [] : [i]));
  const ends = [shown[0], shown.at(-1)];
  const best = data.findIndex((r) => r.rate === peak);
  const keep = new Set([...ends, best]);
  const lift = ends.some((e) => e !== undefined && Math.abs(e - best) === 1);
  return (
    <ChartContainer
      config={rateConfig}
      className={cn(chartBox, '@container/rate')}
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
          interval={data.length > 9 ? Math.ceil(data.length / 5) - 1 : 0}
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
            content={(raw: unknown) => {
              const {
                x,
                y,
                value,
                index = 0,
              } = raw as {
                x?: number | string;
                y?: number | string;
                value?: unknown;
                index?: number;
              };
              if (value == null || (data.length > 9 && index !== best))
                return null;
              return (
                <text
                  x={x}
                  y={Number(y) - 10}
                  textAnchor="middle"
                  style={strongTick}
                  className={
                    !keep.has(index)
                      ? '@max-[440px]/rate:hidden'
                      : lift && index === best
                        ? '@max-[440px]/rate:-translate-y-4'
                        : undefined
                  }
                >
                  {pct(Number(value), 1)}
                </text>
              );
            }}
          />
        </Area>
      </ComposedChart>
    </ChartContainer>
  );
}
