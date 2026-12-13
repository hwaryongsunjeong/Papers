'use client';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  ReferenceLine,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
} from 'recharts';
import { TipBox, tipData, type TipProps } from '@/components/common/ChartTip';
import { ChartContainer, ChartTooltip } from '@/components/ui';
import { modelTones } from '../utils/comparison';
import type {
  CoreMetric,
  DotRow,
  Slot,
  latencyRows,
  modelKeys,
} from '../utils/reportView';

/**
 * AI LAB 보고서 차트(shadcn chart + Recharts, ADR-20261212). 저장된 스냅샷 숫자로만 그린다.
 * 모델 색은 A·B·C 자리를 따르고(modelTones), 글자는 색 대신 본문 색을 쓴다.
 */

type Key = ReturnType<typeof modelKeys>[number];
const tick = { fontSize: 11, fill: '#77727c' };
const grid = '#ece9ef';
const toneOf = (slot: Slot) => modelTones[slot.charCodeAt(0) - 65];

const format = (value: number, unit: string) =>
  `${Number.isInteger(value) ? value : value.toFixed(unit === '초' ? 2 : 1)}${unit}`;

/** 범례: 두 모델 이상일 때만 */
export function ModelLegend({ keys }: { keys: Key[] }) {
  if (keys.length < 2) return null;
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-muted-foreground">
      {keys.map((k) => (
        <li key={k.slot} className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-full"
            style={{ background: toneOf(k.slot) }}
          />
          <span className="font-semibold text-foreground">{k.slot}</span>
          {k.short}
        </li>
      ))}
    </ul>
  );
}

// 핵심 지표 하나: 모델별 가로 막대 -----------------------------------------

export function MetricBars({
  metric,
  keys,
}: {
  metric: CoreMetric;
  keys: Key[];
}) {
  const data = metric.values.map((v) => ({
    ...v,
    name: keys.find((k) => k.slot === v.slot)?.short ?? v.slot,
    color: toneOf(v.slot),
  }));
  const percent = metric.unit === '%';
  const max = percent ? 100 : Math.max(...data.map((d) => d.value)) * 1.3 || 1;
  return (
    <ChartContainer
      config={{ value: { label: metric.name } }}
      className="aspect-auto w-full"
      style={{ height: data.length * 26 + 4 }}
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 2, right: 64, bottom: 2, left: 0 }}
        barCategoryGap={6}
        accessibilityLayer
      >
        <XAxis type="number" hide domain={[0, max]} />
        <YAxis
          type="category"
          dataKey="slot"
          width={18}
          tickLine={false}
          axisLine={false}
          tick={{ ...tick, fontWeight: 600 }}
        />
        <ChartTooltip
          cursor={false}
          content={(props: TipProps<(typeof data)[number]>) => {
            const d = tipData(props);
            return d ? (
              <TipBox
                title={metric.name}
                rows={[
                  {
                    label: `${d.slot} ${d.name}`,
                    value: format(d.value, metric.unit),
                    color: d.color,
                  },
                ]}
              />
            ) : null;
          }}
        />
        <Bar
          dataKey="value"
          barSize={14}
          radius={[0, 4, 4, 0]}
          background={percent ? { fill: '#f3f1f5', radius: 4 } : undefined}
          isAnimationActive={false}
        >
          {data.map((d) => (
            <Cell key={d.slot} fill={d.color} />
          ))}
          <LabelList
            dataKey="value"
            content={(props) => {
              const {
                x = 0,
                y = 0,
                width = 0,
                height = 0,
                index = 0,
              } = props as {
                x?: number;
                y?: number;
                width?: number;
                height?: number;
                index?: number;
              };
              const d = data[index];
              return (
                <text
                  x={Number(x) + Number(width) + 6}
                  y={Number(y) + Number(height) / 2}
                  dy={4}
                  fontSize={11.5}
                  fontWeight={d.best ? 700 : 500}
                  fill={d.best ? '#1f1b22' : '#6b6670'}
                >
                  {format(d.value, metric.unit)}
                  {d.best ? ' ●' : ''}
                </text>
              );
            }}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

// 점 그래프: 항목(교과·위험 유형)별 모델 값 --------------------------------

export function DotPlot({
  rows,
  keys,
  label,
  unit = '%',
}: {
  rows: DotRow[];
  keys: Key[];
  label: string;
  unit?: string;
}) {
  const low = Math.max(
    0,
    Math.floor((Math.min(...rows.map((r) => r.min)) - 4) / 10) * 10,
  );
  const ticks = Array.from(
    { length: Math.round((100 - low) / 10) + 1 },
    (_, i) => low + i * 10,
  );
  const series = keys.map((k) => ({
    key: k,
    data: rows.flatMap((r) =>
      r[k.slot] === undefined
        ? []
        : [{ subject: r.subject, value: r[k.slot]! }],
    ),
  }));
  return (
    <ChartContainer
      config={{ value: { label } }}
      className="aspect-auto w-full"
      style={{ height: rows.length * 34 + 30 }}
    >
      <ScatterChart
        margin={{ top: 6, right: 14, bottom: 0, left: 0 }}
        accessibilityLayer
      >
        <CartesianGrid horizontal={false} stroke={grid} />
        <XAxis
          type="number"
          dataKey="value"
          domain={[low, 100]}
          ticks={ticks}
          tickLine={false}
          axisLine={false}
          tick={tick}
          tickFormatter={(v: number) => `${v}`}
        />
        <YAxis
          type="category"
          dataKey="subject"
          allowDuplicatedCategory={false}
          reversed
          width={66}
          tickLine={false}
          axisLine={false}
          tick={{ ...tick, fill: '#3d3842' }}
        />
        {keys.length > 1 &&
          rows.map((r) => (
            <ReferenceLine
              key={r.subject}
              segment={[
                { x: r.min, y: r.subject },
                { x: r.max, y: r.subject },
              ]}
              stroke="#e2dee7"
              strokeWidth={6}
              strokeLinecap="butt"
              ifOverflow="extendDomain"
            />
          ))}
        <ChartTooltip
          cursor={false}
          content={(props: TipProps<{ subject: string }>) => {
            const d = tipData(props);
            const row = d && rows.find((r) => r.subject === d.subject);
            return row ? (
              <TipBox
                title={`${row.subject} ${label}`}
                rows={keys.flatMap((k) =>
                  row[k.slot] === undefined
                    ? []
                    : [
                        {
                          label: `${k.slot} ${k.short}`,
                          value: format(row[k.slot]!, unit),
                          color: toneOf(k.slot),
                        },
                      ],
                )}
              />
            ) : null;
          }}
        />
        {series.map(({ key, data }) => (
          <Scatter
            key={key.slot}
            name={key.short}
            data={data}
            fill={toneOf(key.slot)}
            isAnimationActive={false}
            shape={(props: { cx?: number; cy?: number }) => (
              <circle
                cx={props.cx}
                cy={props.cy}
                r={5.5}
                fill={toneOf(key.slot)}
                stroke="#fff"
                strokeWidth={2}
              />
            )}
          />
        ))}
      </ScatterChart>
    </ChartContainer>
  );
}

// 응답 성능: 첫 글자 시간 → 포화 시 응답 시간 (아령) ------------------------

type Latency = ReturnType<typeof latencyRows>[number];

export function LatencyDumbbell({ rows }: { rows: Latency[] }) {
  const max = Math.ceil(Math.max(...rows.map((r) => r.saturated)) * 1.15);
  const ticks = Array.from(
    { length: Math.floor(max / 2) + 1 },
    (_, i) => i * 2,
  );
  return (
    <ChartContainer
      config={{ range: { label: '응답 시간' } }}
      className="aspect-auto w-full"
      style={{ height: rows.length * 44 + 30 }}
    >
      <ComposedChart
        data={rows}
        layout="vertical"
        margin={{ top: 14, right: 18, bottom: 0, left: 0 }}
        accessibilityLayer
      >
        <CartesianGrid horizontal={false} stroke={grid} />
        <XAxis
          type="number"
          domain={[0, max]}
          ticks={ticks}
          tickLine={false}
          axisLine={false}
          tick={tick}
          tickFormatter={(v: number) => `${v}초`}
        />
        <YAxis
          type="category"
          dataKey="slot"
          width={18}
          tickLine={false}
          axisLine={false}
          tick={{ ...tick, fontWeight: 600 }}
        />
        <ChartTooltip
          cursor={false}
          content={(props: TipProps<Latency>) => {
            const d = tipData(props);
            return d ? (
              <TipBox
                title={`${d.slot} ${d.short}`}
                rows={[
                  { label: '첫 글자 p95', value: format(d.first, '초') },
                  { label: '포화 시 p95', value: format(d.saturated, '초') },
                  ...(d.failure === null
                    ? []
                    : [
                        {
                          label: '실패·타임아웃',
                          value: format(d.failure, '%'),
                        },
                      ]),
                ]}
              />
            ) : null;
          }}
        />
        <Bar
          dataKey="range"
          barSize={12}
          isAnimationActive={false}
          shape={(props: unknown) => {
            const {
              x = 0,
              y = 0,
              width = 0,
              height = 0,
              payload,
            } = props as {
              x?: number;
              y?: number;
              width?: number;
              height?: number;
              payload: Latency;
            };
            const color = toneOf(payload.slot);
            const cy = y + height / 2;
            const end = x + width;
            return (
              <g>
                <line
                  x1={x}
                  x2={end}
                  y1={cy}
                  y2={cy}
                  stroke={color}
                  strokeOpacity={0.35}
                  strokeWidth={3}
                  strokeLinecap="round"
                />
                <circle
                  cx={x}
                  cy={cy}
                  r={5.5}
                  fill="#fff"
                  stroke={color}
                  strokeWidth={2.5}
                />
                <circle
                  cx={end}
                  cy={cy}
                  r={6}
                  fill={color}
                  stroke="#fff"
                  strokeWidth={2}
                />
                {width > 40 && (
                  <text
                    x={x}
                    y={cy - 11}
                    textAnchor="middle"
                    fontSize={10.5}
                    fill="#6b6670"
                  >
                    {format(payload.first, '초')}
                  </text>
                )}
                <text
                  x={end}
                  y={cy - 11}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={600}
                  fill="#1f1b22"
                >
                  {format(payload.saturated, '초')}
                </text>
              </g>
            );
          }}
        />
      </ComposedChart>
    </ChartContainer>
  );
}
