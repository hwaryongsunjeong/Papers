'use client';
// 정형 문서 차트(대시보드와 같은 shadcn chart + Recharts, ADR-20261212). report_data만 그린다.
import type { ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartContainer, type ChartConfig } from '@/components/ui';
import type { Bin, Insight } from '../utils/reportInsights';
import { C, strongTick, tick } from './ChartFigure';

const config = {
  value: { label: '값', color: 'var(--chart-1)' },
} satisfies ChartConfig;

/** 강좌 로그 분석 리포트의 Figure와 같은 틀 */
export function ReportFigure({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: string;
  children: ReactNode;
}) {
  return (
    <figure className="m-0 min-w-0 rounded-xl border border-border/70 p-4">
      <figcaption className="mb-3 flex flex-wrap items-baseline gap-2 text-[13px] font-semibold">
        {title}
        {meta && (
          <span className="text-xs font-normal text-muted-foreground">
            {meta}
          </span>
        )}
      </figcaption>
      {children}
    </figure>
  );
}

/** 가로 막대(0~100%) */
export function PercentBars({
  rows,
  name,
}: {
  rows: { label: string; value: number }[];
  name: string;
}) {
  const data = rows.map((r) => ({ ...r, text: `${Math.round(r.value)}%` }));
  return (
    <ChartContainer
      config={config}
      className="aspect-auto w-full"
      style={{ height: Math.max(66, data.length * 36) }}
      aria-label={`${name}: ${data.map((d) => `${d.label} ${d.text}`).join(', ')}`}
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 0, right: 40, bottom: 0, left: 0 }}
      >
        <XAxis type="number" hide domain={[0, 100]} />
        <YAxis
          type="category"
          dataKey="label"
          width={88}
          tickLine={false}
          axisLine={false}
          tick={{ ...tick, fontSize: 13, fill: C.ink }}
        />
        <Bar
          dataKey="value"
          fill="var(--color-value)"
          barSize={12}
          radius={6}
          minPointSize={4}
          background={{ fill: C.soft, radius: 6 }}
          isAnimationActive={false}
        >
          <LabelList
            dataKey="text"
            position="right"
            style={{ ...strongTick, fill: C.ink }}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

/** 세로 막대 분포(학습자 수). focus 칸은 브랜드 색, 나머지는 회색 */
export function BinColumns({ bins, name }: { bins: Bin[]; name: string }) {
  return (
    <ChartContainer
      config={config}
      className="aspect-auto w-full"
      style={{ height: 200 }}
      aria-label={`${name}: ${bins.map((d) => `${d.label} ${d.value}명`).join(', ')}`}
    >
      <BarChart
        data={bins}
        margin={{ top: 20, right: 0, bottom: 0, left: 0 }}
        barCategoryGap={6}
      >
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tick={tick}
          interval={0}
        />
        <YAxis hide domain={[0, (max: number) => Math.max(1, max)]} />
        <Bar
          dataKey="value"
          radius={[4, 4, 2, 2]}
          maxBarSize={44}
          minPointSize={2}
          isAnimationActive={false}
        >
          {bins.map((d) => (
            <Cell key={d.label} fill={d.focus ? C.brand : C.quiet} />
          ))}
          <LabelList
            dataKey="value"
            position="top"
            style={{ ...strongTick, fill: C.ink }}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

/** 퀴즈 점수 추이(응시 순서) */
export function ScoreTrend({
  rows,
  avg,
}: {
  rows: { label: string; value: number }[];
  avg: number | null;
}) {
  return (
    <ChartContainer
      config={config}
      className="aspect-auto w-full"
      style={{ height: 220 }}
      aria-label={`퀴즈 점수 추이: ${rows.map((d) => `${d.label} ${d.value}점`).join(', ')}`}
    >
      <LineChart
        data={rows}
        margin={{ top: 20, right: 12, bottom: 0, left: -16 }}
      >
        <CartesianGrid vertical={false} stroke={C.line} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={tick} />
        <YAxis
          domain={[0, 100]}
          tickLine={false}
          axisLine={false}
          tick={tick}
        />
        {avg != null && (
          <ReferenceLine
            y={avg}
            stroke={C.ink}
            strokeDasharray="4 4"
            strokeOpacity={0.45}
          />
        )}
        <Line
          dataKey="value"
          stroke="var(--color-value)"
          strokeWidth={2}
          dot={{ r: 4, fill: C.brand, stroke: C.card, strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}

// 강좌 로그 화면의 의미 색(course-logs parts.tsx의 tone과 같은 값)
const tone = { bad: '#b45317', good: '#3f8a7c' } as const;

/** 핵심 발견 카드(강좌 로그 분석 리포트의 개선 포인트 카드 모양, 증상·근거) */
export function InsightCards({
  items,
  empty,
}: {
  items: Insight[];
  empty: string;
}) {
  if (!items.length)
    return (
      <p className="m-0 rounded-xl bg-[#f7f7f9] p-4 text-sm text-muted-foreground">
        {empty}
      </p>
    );
  return (
    <ol className="m-0 grid list-none gap-3 p-0">
      {items.map((it, i) => (
        <li key={it.title} className="rounded-xl border border-border/70 p-4">
          {/* 번호·제목·지표를 한 줄에, 좁으면 지표만 다음 줄로 */}
          <p className="m-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 leading-snug">
            <span className="text-[15px] font-bold">
              <span className="mr-2 text-xs font-semibold text-muted-foreground tabular-nums">
                {i + 1}
              </span>
              {it.title}
            </span>
            <span
              className="text-[13px] font-medium"
              style={{ color: tone[it.tone] }}
            >
              {it.symptom}
            </span>
          </p>
          <ul className="m-0 mt-3 grid gap-1 pl-4 text-[13px] leading-relaxed text-[#3a3a42]">
            {it.evidence.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
