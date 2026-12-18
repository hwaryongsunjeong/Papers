'use client';
// 퀴즈 점수 추이 차트 (shadcn chart + Recharts, ADR-20261212).
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  Scatter,
  XAxis,
  YAxis,
  usePlotArea,
} from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui';
import { scoreRows } from '../utils/chartData';
import type { ScorePoint } from '../utils/details';
import { shortDate, type LearningCalendar } from '../utils/format';
import { C, chartBox, tick, tipContent } from './ChartFigure';

const scoreConfig = {
  line: { label: '점수', color: 'var(--chart-1)' },
} satisfies ChartConfig;

/**
 * 평균선 이름표. 평균선 위에 두면 점·선을 가려서 그래프 위 여백 오른쪽에
 * 점선 표시와 함께 둔다(12/18 사용자 결정)
 */
function AvgKey({ avg }: { avg: number }) {
  const area = usePlotArea();
  if (!area) return null;
  return (
    <foreignObject x={area.x} y={area.y - 22} width={area.width} height={18}>
      <div
        className="flex h-full items-center justify-end gap-1.5 text-sm font-bold"
        style={{ color: C.ink2 }}
      >
        {/* 평균선과 같은 점선 무늬 */}
        <svg aria-hidden width={20} height={2} className="shrink-0">
          <line
            x1={0}
            y1={1}
            x2={20}
            y2={1}
            stroke={C.ink}
            strokeOpacity={0.45}
            strokeWidth={2}
            strokeDasharray="4 4"
          />
        </svg>
        전체 평균 {avg.toFixed(1)}
      </div>
    </foreignObject>
  );
}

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
          dataKey="day"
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
        />
        <AvgKey avg={avg} />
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
              fill={props.payload?.inRange ? C.brand : C.quiet}
              stroke={C.card}
              strokeWidth={dot < 5 ? 1 : 2}
            />
          )}
        />
      </ComposedChart>
    </ChartContainer>
  );
}
