'use client';
import { useId } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  ReferenceArea,
  ReferenceLine,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui';
import type { WatchBin } from '../types';
import {
  aspectLabels,
  thresholds,
  timeLabel,
  type AspectStat,
  type BinRange,
  type Stage,
} from '../utils/analysis';
import { formatNumber, tone } from './parts';

/**
 * 강좌 로그 차트(shadcn chart + Recharts, ADR-20261212).
 * 대시보드와 과목 분석 리포트 문서가 같은 부품을 쓴다. 입력은 모두 숫자 스냅샷이다.
 */

const tick = { fontSize: 11, fill: '#8a8a93' };

/** shadcn 툴팁과 같은 모양의 작은 상자 */
function TipBox({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: string; color?: string }[];
}) {
  return (
    <div className="grid min-w-36 gap-1.5 rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs shadow-xl">
      <p className="m-0 font-medium">{title}</p>
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-2">
          {row.color && (
            <span
              className="size-2.5 shrink-0 rounded-[2px]"
              style={{ background: row.color }}
            />
          )}
          <span className="text-muted-foreground">{row.label}</span>
          <span className="ml-auto font-mono font-medium tabular-nums">
            {row.value}
          </span>
        </div>
      ))}
    </div>
  );
}

type TipProps<T> = {
  active?: boolean;
  payload?: readonly { payload?: T }[];
};
const tipData = <T,>(props: TipProps<T>): T | null =>
  props.active && props.payload?.length
    ? (props.payload[0].payload ?? null)
    : null;

// 단계별 남은 학생 -------------------------------------------------------

const funnelConfig = {
  count: { label: '학생 수', color: 'var(--chart-1)' },
} satisfies ChartConfig;

/** 단계별 남은 학생. 기준 이상 빠진 단계는 주황으로 표시한다 */
export function FunnelChart({ stages }: { stages: Stage[] }) {
  const data = stages.map((stage, i) => ({
    ...stage,
    flagged: i > 0 && stage.drop >= thresholds.stageDrop,
    dropLabel: i === 0 ? '' : `−${stage.drop}%`,
  }));
  return (
    <ChartContainer
      config={funnelConfig}
      className="aspect-auto w-full"
      style={{ height: stages.length * 40 + 8 }}
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 0, right: 48, bottom: 0, left: 0 }}
        barCategoryGap={8}
        accessibilityLayer
      >
        <XAxis type="number" hide domain={[0, stages[0]?.count || 1]} />
        <YAxis
          type="category"
          dataKey="label"
          width={84}
          tickLine={false}
          axisLine={false}
          tick={tick}
        />
        <ChartTooltip
          cursor={false}
          content={(props: TipProps<(typeof data)[number]>) => {
            const d = tipData(props);
            return d ? (
              <TipBox
                title={d.label}
                rows={[
                  { label: '학생', value: `${formatNumber(d.count)}명` },
                  { label: '수강 시작 대비', value: `${d.share}%` },
                  ...(d.dropLabel
                    ? [{ label: '앞 단계 대비 이탈', value: `${d.drop}%` }]
                    : []),
                ]}
              />
            ) : null;
          }}
        />
        <Bar
          dataKey="count"
          radius={6}
          background={{ fill: '#f3f3f6', radius: 6 }}
          isAnimationActive={false}
        >
          {data.map((d) => (
            <Cell key={d.key} fill={d.flagged ? '#f3d2bb' : '#ecdade'} />
          ))}
          <LabelList
            dataKey="count"
            position="insideLeft"
            offset={8}
            content={(props) => {
              const {
                x = 0,
                y = 0,
                height = 0,
                index = 0,
              } = props as {
                x?: number;
                y?: number;
                height?: number;
                index?: number;
              };
              const d = data[index];
              return (
                <text
                  x={Number(x) + 8}
                  y={Number(y) + Number(height) / 2}
                  dy={4}
                  fontSize={11}
                  fontWeight={600}
                  fill={d.flagged ? tone.bad : '#3a2328'}
                >
                  {formatNumber(d.count)}명
                </text>
              );
            }}
          />
          <LabelList
            dataKey="dropLabel"
            position="right"
            content={(props) => {
              const {
                y = 0,
                height = 0,
                index = 0,
              } = props as {
                y?: number;
                height?: number;
                index?: number;
              };
              const d = data[index];
              if (!d.dropLabel) return null;
              return (
                <text
                  x="100%"
                  dx={-2}
                  y={Number(y) + Number(height) / 2}
                  dy={4}
                  textAnchor="end"
                  fontSize={11}
                  fontWeight={d.flagged ? 700 : 400}
                  fill={d.flagged ? tone.bad : '#8a8a93'}
                >
                  {d.dropLabel}
                </text>
              );
            }}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

// 영상 시청 곡선 -------------------------------------------------------

const watchConfig = {
  viewers: { label: '시청 중', color: 'var(--chart-1)' },
  density: { label: '되감기', color: 'var(--chart-4)' },
} satisfies ChartConfig;

/** 영상 30초 구간별 시청자 수 곡선, 멈춤이 몰린 구간, 구간별 되감기 */
export function WatchCurve({
  bins,
  seconds,
  leaves,
  rewinds,
  title,
}: {
  bins: WatchBin[];
  seconds: number;
  leaves: BinRange[];
  rewinds: BinRange[];
  title: string;
}) {
  const gradient = useId().replace(/:/g, '');
  const step = thresholds.binSeconds;
  const data = bins.map((b, i) => ({
    t: i * step + step / 2,
    from: i * step,
    viewers: b.viewers,
    leaves: b.leaves,
    rewinds: b.rewinds,
    density: b.viewers ? Math.round((b.rewinds / b.viewers) * 1000) / 10 : 0,
    rewindHot: rewinds.some((r) => i * step >= r.from && i * step < r.to),
  }));
  // DEFAULT: 되감기 막대 높이 기준은 최소 25%. 몰린 구간이 없는 영상에서 막대가 과장되지 않게 한다
  const maxDensity = Math.max(25, ...data.map((d) => d.density));
  const tickEvery = seconds > 900 ? 240 : 120;
  const ticks = Array.from(
    { length: Math.floor(seconds / tickEvery) + 1 },
    (_, i) => i * tickEvery,
  );
  return (
    <ChartContainer
      config={watchConfig}
      className="aspect-auto h-[230px] w-full"
      aria-label={`${title}. ${[
        ...leaves.map(
          (r) => `${timeLabel(r.from)}~${timeLabel(r.to)} 멈춤 ${r.rate}%`,
        ),
        ...rewinds.map(
          (r) => `${timeLabel(r.from)}~${timeLabel(r.to)} 되감기 ${r.rate}%`,
        ),
      ].join(', ')}`}
    >
      <ComposedChart
        data={data}
        margin={{ top: 22, right: 8, bottom: 0, left: -12 }}
        accessibilityLayer
      >
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--color-viewers)"
              stopOpacity={0.24}
            />
            <stop
              offset="100%"
              stopColor="var(--color-viewers)"
              stopOpacity={0.02}
            />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#ececf0" />
        <XAxis
          dataKey="t"
          type="number"
          domain={[0, seconds]}
          ticks={ticks}
          tickFormatter={timeLabel}
          tickLine={false}
          axisLine={false}
          tick={tick}
        />
        <YAxis
          yAxisId="viewers"
          tickLine={false}
          axisLine={false}
          tick={tick}
          width={44}
          allowDecimals={false}
        />
        <YAxis
          yAxisId="density"
          orientation="right"
          hide
          domain={[0, maxDensity / 0.28]}
        />
        {leaves.map((r) => (
          <ReferenceArea
            key={`leave-${r.from}`}
            yAxisId="viewers"
            x1={r.from}
            x2={r.to}
            fill={tone.badSoft}
            fillOpacity={1}
            ifOverflow="extendDomain"
            label={{
              value: `멈춤 ${r.rate}%`,
              position: 'top',
              fontSize: 11,
              fontWeight: 600,
              fill: tone.bad,
            }}
          />
        ))}
        <ChartTooltip
          cursor={{ stroke: '#d9d9df' }}
          content={(props: TipProps<(typeof data)[number]>) => {
            const d = tipData(props);
            return d ? (
              <TipBox
                title={`${timeLabel(d.from)}~${timeLabel(Math.min(seconds, d.from + step))}`}
                rows={[
                  {
                    label: '시청 중',
                    value: `${d.viewers}명`,
                    color: tone.brand,
                  },
                  { label: '멈춤', value: `${d.leaves}명`, color: tone.bad },
                  {
                    label: '되감기',
                    value: `${d.rewinds}회`,
                    color: tone.warn,
                  },
                ]}
              />
            ) : null;
          }}
        />
        <Bar
          yAxisId="density"
          dataKey="density"
          barSize={9}
          radius={[2, 2, 0, 0]}
          isAnimationActive={false}
        >
          {data.map((d) => (
            <Cell
              key={d.from}
              fill={d.rewindHot ? tone.warn : '#d9d9df'}
              fillOpacity={d.rewindHot ? 0.95 : 0.6}
            />
          ))}
        </Bar>
        <Area
          yAxisId="viewers"
          dataKey="viewers"
          type="monotone"
          stroke="var(--color-viewers)"
          strokeWidth={2}
          fill={`url(#${gradient})`}
          isAnimationActive={false}
          dot={false}
          activeDot={{ r: 3.5 }}
        />
        {rewinds.map((r) => (
          <ReferenceArea
            key={`rewind-${r.from}`}
            yAxisId="density"
            x1={r.from}
            x2={r.to}
            y1={0}
            y2={maxDensity * 1.15}
            fill="transparent"
            label={{
              value: `되감기 ${r.rate}%`,
              position: 'insideTop',
              offset: -12,
              fontSize: 11,
              fontWeight: 600,
              fill: tone.warn,
            }}
          />
        ))}
      </ComposedChart>
    </ChartContainer>
  );
}

// 항목별 반응 -----------------------------------------------------------

const aspectConfig = {
  negative: { label: '부정', color: 'var(--chart-3)' },
  positive: { label: '긍정', color: 'var(--chart-2)' },
} satisfies ChartConfig;

/** 항목별 긍정(오른쪽)·부정(왼쪽) 언급 수 */
export function AspectBars({ stats }: { stats: AspectStat[] }) {
  const data = stats.map((s) => ({
    label: aspectLabels[s.aspect],
    negative: -s.negative,
    positive: s.positive,
  }));
  const max = Math.max(
    1,
    ...stats.map((s) => Math.max(s.positive, s.negative)),
  );
  return (
    <div>
      <div className="mb-2 flex justify-center gap-4 text-[11px] font-medium text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span
            className="size-2 rounded-full"
            style={{ background: tone.bad }}
          />
          부정
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="size-2 rounded-full"
            style={{ background: tone.good }}
          />
          긍정
        </span>
      </div>
      <ChartContainer
        config={aspectConfig}
        className="aspect-auto w-full"
        style={{ height: stats.length * 34 + 4 }}
      >
        <BarChart
          data={data}
          layout="vertical"
          stackOffset="sign"
          margin={{ top: 0, right: 24, bottom: 0, left: 0 }}
          barCategoryGap={9}
          accessibilityLayer
        >
          <XAxis type="number" hide domain={[-max * 1.15, max * 1.15]} />
          <YAxis
            type="category"
            dataKey="label"
            width={100}
            tickLine={false}
            axisLine={false}
            tick={{ ...tick, fill: '#3a3a42' }}
          />
          <ReferenceLine x={0} stroke="#d9d9df" />
          <ChartTooltip
            cursor={{ fill: '#f7f7f9' }}
            content={(props: TipProps<(typeof data)[number]>) => {
              const d = tipData(props);
              return d ? (
                <TipBox
                  title={d.label}
                  rows={[
                    {
                      label: '긍정',
                      value: `${d.positive}건`,
                      color: tone.good,
                    },
                    {
                      label: '부정',
                      value: `${-d.negative}건`,
                      color: tone.bad,
                    },
                  ]}
                />
              ) : null;
            }}
          />
          <Bar
            dataKey="negative"
            stackId="a"
            fill="var(--color-negative)"
            radius={[5, 0, 0, 5]}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="negative"
              // 음수 막대는 x·width 방향이 뒤집힐 수 있어 왼쪽 끝을 직접 구한다
              content={(props) => {
                const {
                  x = 0,
                  y = 0,
                  width = 0,
                  height = 0,
                  value,
                } = props as {
                  x?: number;
                  y?: number;
                  width?: number;
                  height?: number;
                  value?: number;
                };
                if (!value) return null;
                const left = Math.min(Number(x), Number(x) + Number(width));
                return (
                  <text
                    x={left - 6}
                    y={Number(y) + Number(height) / 2}
                    dy={4}
                    textAnchor="end"
                    fontSize={11}
                    fontWeight={600}
                    fill={tone.bad}
                  >
                    {-value}
                  </text>
                );
              }}
            />
          </Bar>
          <Bar
            dataKey="positive"
            stackId="a"
            fill="var(--color-positive)"
            radius={[0, 5, 5, 0]}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="positive"
              position="right"
              formatter={(v: unknown) => (Number(v) ? Number(v) : '')}
              className="fill-[#3f8a7c] text-[11px] font-semibold"
            />
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  );
}

// 별점 영향 × 만족도 --------------------------------------------------------

export const isPriority = (s: AspectStat) =>
  !s.sparse && s.satisfaction < 50 && s.impact >= 1;

const matrixConfig = {
  impact: { label: '별점 영향', color: 'var(--chart-1)' },
} satisfies ChartConfig;

/** 같은 쪽 이름표가 겹치지 않게 데이터 공간에서 미리 아래로 밀 값을 정한다 */
function labelNudges(stats: AspectStat[], span: number) {
  const nudges = new Map<string, number>();
  const sorted = [...stats].sort((a, b) => b.impact - a.impact);
  sorted.forEach((s, i) => {
    const near = sorted
      .slice(0, i)
      .filter(
        (o) =>
          Math.abs(o.satisfaction - s.satisfaction) < 30 &&
          o.satisfaction >= 70 === s.satisfaction >= 70 &&
          Math.abs(o.impact - s.impact) < span * 0.07,
      );
    nudges.set(s.aspect, near.length * 13);
  });
  return nudges;
}

/** 별점 영향 × 만족도. 왼쪽 위(영향 큼·만족 낮음)가 우선 개선 */
export function ImpactMatrix({ stats }: { stats: AspectStat[] }) {
  const shown = stats.filter((s) => s.positive + s.negative > 0);
  const impacts = shown.map((s) => s.impact);
  const top = Math.max(2, Math.ceil(Math.max(0, ...impacts)));
  const bottom = Math.min(0, Math.floor(Math.min(0, ...impacts)));
  const nudges = labelNudges(shown, top - bottom);
  const data = shown.map((s) => ({
    ...s,
    x: Math.min(96, Math.max(4, s.satisfaction)),
    y: s.impact,
    label: aspectLabels[s.aspect],
    priority: isPriority(s),
  }));
  // DEFAULT: 사분면 경계는 만족도 50%, 별점 영향 1점
  const tiles = [
    {
      x1: 0,
      x2: 50,
      y1: 1,
      y2: top,
      fill: '#fcefe5',
      label: '우선 개선',
      color: tone.bad,
      at: 'insideTopLeft',
    },
    {
      x1: 50,
      x2: 100,
      y1: 1,
      y2: top,
      fill: '#edf6f3',
      label: '강점 유지',
      color: tone.good,
      at: 'insideTopRight',
    },
    {
      x1: 0,
      x2: 50,
      y1: bottom,
      y2: 1,
      fill: '#f7f7f9',
      label: '지켜보기',
      color: '#8a8a93',
      at: 'insideBottomLeft',
    },
    {
      x1: 50,
      x2: 100,
      y1: bottom,
      y2: 1,
      fill: '#f7f7f9',
      label: '현 수준 유지',
      color: '#8a8a93',
      at: 'insideBottomRight',
    },
  ] as const;
  return (
    <ChartContainer
      config={matrixConfig}
      className="aspect-auto h-[300px] w-full"
    >
      <ScatterChart
        margin={{ top: 4, right: 8, bottom: 16, left: -8 }}
        accessibilityLayer
      >
        {tiles.map((t) => (
          <ReferenceArea
            key={t.label}
            x1={t.x1}
            x2={t.x2}
            y1={t.y1}
            y2={t.y2}
            ifOverflow="hidden"
            shape={(props: {
              x?: number;
              y?: number;
              width?: number;
              height?: number;
            }) => (
              <rect
                x={Number(props.x) + 2}
                y={Number(props.y) + 2}
                width={Math.max(0, Number(props.width) - 4)}
                height={Math.max(0, Number(props.height) - 4)}
                rx={10}
                fill={t.fill}
              />
            )}
            label={{
              value: t.label,
              position: t.at,
              offset: 12,
              fontSize: 10.5,
              fontWeight: 700,
              fill: t.color,
            }}
          />
        ))}
        <XAxis
          type="number"
          dataKey="x"
          domain={[0, 100]}
          ticks={[0, 50, 100]}
          tickFormatter={(v: number) => `${v}%`}
          tickLine={false}
          axisLine={false}
          tick={{ ...tick, fontSize: 10 }}
          label={{
            value: '만족도 (언급 중 긍정 비율) →',
            position: 'insideBottom',
            offset: -12,
            fontSize: 10.5,
            fill: '#6b6b74',
          }}
        />
        <YAxis
          type="number"
          dataKey="y"
          domain={[bottom, top]}
          ticks={[bottom, 1, top]}
          tickLine={false}
          axisLine={false}
          tick={{ ...tick, fontSize: 10 }}
          width={44}
          label={{
            value: '별점 영향 (점) →',
            angle: -90,
            position: 'insideLeft',
            offset: 20,
            fontSize: 10.5,
            fill: '#6b6b74',
            style: { textAnchor: 'middle' },
          }}
        />
        <ZAxis range={[60, 60]} />
        <ChartTooltip
          cursor={false}
          content={(props: TipProps<(typeof data)[number]>) => {
            const d = tipData(props);
            return d ? (
              <TipBox
                title={d.label}
                rows={[
                  { label: '만족도', value: `${d.satisfaction}%` },
                  { label: '별점 영향', value: `${d.impact}점` },
                  {
                    label: '언급',
                    value: `긍정 ${d.positive} · 부정 ${d.negative}`,
                  },
                ]}
              />
            ) : null;
          }}
        />
        <Scatter
          data={data}
          isAnimationActive={false}
          shape={(props: {
            cx?: number;
            cy?: number;
            payload?: (typeof data)[number];
          }) => {
            const d = props.payload!;
            const cx = Number(props.cx);
            const cy = Number(props.cy);
            const right = d.x >= 70;
            const color = d.priority
              ? tone.bad
              : d.satisfaction >= 50
                ? tone.good
                : '#6b6b74';
            const dy = nudges.get(d.aspect) ?? 0;
            return (
              <g>
                {d.priority && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={11}
                    fill={tone.bad}
                    opacity={0.14}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={d.priority ? 5 : 4}
                  fill={d.sparse ? 'white' : color}
                  stroke={color}
                  strokeWidth={1.5}
                  strokeDasharray={d.sparse ? '2 1.5' : undefined}
                />
                <text
                  x={cx + (right ? -10 : 10)}
                  y={cy + 3.5 + dy}
                  fontSize={10.5}
                  fontWeight={d.priority ? 700 : 500}
                  textAnchor={right ? 'end' : 'start'}
                  fill={
                    d.sparse ? '#9a9aa3' : d.priority ? tone.bad : '#3a3a42'
                  }
                >
                  {d.label}
                </text>
              </g>
            );
          }}
        />
      </ScatterChart>
    </ChartContainer>
  );
}

/** 매트릭스 아래 설명: 우선 개선 항목과 범례 */
export function ImpactSummary({ stats }: { stats: AspectStat[] }) {
  const priority = stats.filter(isPriority).sort((a, b) => b.impact - a.impact);
  return (
    <div className="mt-4 grid gap-3">
      {priority.length ? (
        priority.map((s) => (
          <p
            key={s.aspect}
            className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl px-3.5 py-2.5 text-xs"
            style={{ background: tone.badSoft }}
          >
            <span className="font-bold" style={{ color: tone.bad }}>
              우선 개선 · {aspectLabels[s.aspect]}
            </span>
            <span className="text-[#5a4a42]">
              불만 후기의 별점이 칭찬 후기보다 {s.impact}점 낮고, 만족도는{' '}
              {s.satisfaction}%예요.
            </span>
          </p>
        ))
      ) : (
        <p className="m-0 rounded-xl bg-[#f7f7f9] px-3.5 py-2.5 text-xs text-muted-foreground">
          우선 개선 칸에 들어온 항목이 없어요.
        </p>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
        <Mark fill={tone.bad} label="우선 개선" />
        <Mark fill={tone.good} label="만족도 50% 이상" />
        <Mark fill="#6b6b74" label="그 밖의 항목" />
        <Mark
          fill="white"
          stroke="#9a9aa3"
          dashed
          label="언급 5건 미만(참고)"
        />
      </div>
    </div>
  );
}

function Mark({
  fill,
  stroke = fill,
  dashed = false,
  label,
}: {
  fill: string;
  stroke?: string;
  dashed?: boolean;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg viewBox="0 0 10 10" className="size-2.5" aria-hidden>
        <circle
          cx="5"
          cy="5"
          r="4"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.3"
          strokeDasharray={dashed ? '2 1.5' : undefined}
        />
      </svg>
      {label}
    </span>
  );
}

/** 완강률 막대와 비교 기준선 */
export function CompletionBar({
  value,
  base,
}: {
  value: number;
  base: number;
}) {
  const low = base - value >= thresholds.completionGap;
  return (
    <div className="flex min-w-0 items-center gap-2">
      <div className="relative h-2 min-w-16 flex-1 rounded-full bg-[#f0f0f3]">
        <div
          className="h-full rounded-full"
          style={{
            width: `${value}%`,
            background: low ? tone.bad : tone.brand,
          }}
        />
        <span
          className="absolute -top-1 h-4 w-0.5 rounded-full bg-[#1f1f24]/50"
          style={{ left: `${base}%` }}
          title={`비교 기준 ${base}%`}
        />
      </div>
      <span
        className="w-9 shrink-0 text-right text-sm font-semibold tabular-nums"
        style={low ? { color: tone.bad } : undefined}
      >
        {value}%
      </span>
    </div>
  );
}
