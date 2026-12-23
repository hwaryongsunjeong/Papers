'use client';
// 가로 막대 카드: 행동 유형, 학습 단계 (shadcn chart + Recharts, ADR-20261212).
import { Bar, BarChart, LabelList, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui';
import { funnelRows, typeBarRows } from '../utils/chartData';
import { softBrand } from '../utils/charts';
import { ChartCard, EmptyNote, Note } from './ChartCard';
import {
  barRowsBox,
  barRowsHeight,
  C,
  leftLabel,
  rightLabel,
  tipContent,
} from './ChartFigure';

/**
 * 진도 막대 바탕·채움(강의별 진도율 카드와 함께 쓴다. 차트가 아닌 진행률
 * 표시). 채움 색은 쓰는 쪽에서 softBrand를 style로 준다(12/21 사용자 요청)
 */
export const track = 'h-2 overflow-hidden rounded-[4px] bg-muted';
export const fill = 'block h-full rounded-[4px]';

/** 건수 막대 색(세로 막대 칸 차트와 함께 쓴다) */
export const countConfig = {
  value: { label: '건수', color: 'var(--chart-1)' },
} satisfies ChartConfig;

export function TypeBarsCard({
  full = false,
  rows,
  desc,
  note,
}: {
  rows: { label: string; value: number }[];
  desc: string;
  full?: boolean;
  note: string;
}) {
  const data = typeBarRows(rows);
  return (
    <ChartCard
      id="types"
      span={full ? 12 : 4}
      title="학습 행동 유형별 분포"
      desc={desc}
    >
      {!data.length ? (
        <EmptyNote>이 범위에는 학습 기록이 없어요.</EmptyNote>
      ) : (
        <>
          {/* 옆 카드가 더 길면 남는 높이를 막대 간격으로 채운다
              (12/21 사용자 결정, 전에는 바닥이 약 53px 비었음).
              좁은 화면은 최소 높이 그대로 */}
          <ChartContainer
            config={countConfig}
            className={`${barRowsBox} flex-1`}
            style={{ minHeight: barRowsHeight(data.length) }}
            aria-label={`학습 행동 유형별 건수: ${data.map((d) => `${d.label} ${d.text}`).join(', ')}`}
          >
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 0, right: 122, bottom: 0, left: 0 }}
              accessibilityLayer
            >
              <XAxis type="number" hide domain={[0, 'dataMax']} />
              <YAxis
                type="category"
                dataKey="label"
                width={82}
                tickLine={false}
                axisLine={false}
                tick={leftLabel}
              />
              <ChartTooltip cursor={false} content={tipContent} />
              <Bar
                dataKey="value"
                fill={softBrand}
                barSize={8}
                radius={4}
                background={{ fill: C.soft, radius: 4 }}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="text"
                  content={rightLabel(data.map((d) => d.text))}
                />
              </Bar>
            </BarChart>
          </ChartContainer>
          <Note text={note} />
        </>
      )}
    </ChartCard>
  );
}

const shareConfig = {
  share: { label: '시작 대비', color: softBrand },
} satisfies ChartConfig;

export function FunnelCard({ funnel }: { funnel: readonly number[] }) {
  const data = funnelRows(funnel);
  return (
    <ChartCard
      id="funnel"
      span={7}
      title="학습 단계 흐름"
      desc="단계에 도달한 콘텐츠 수"
    >
      {!funnel[0] ? (
        <EmptyNote>이 학습자가 시작한 콘텐츠가 없어요.</EmptyNote>
      ) : (
        <>
          {/* 행동 유형 카드와 같이 남는 높이를 막대 간격으로 채운다
              (12/21 사용자 요청, 전에는 바닥이 약 65px 비었음) */}
          <ChartContainer
            config={shareConfig}
            className={`${barRowsBox} flex-1`}
            style={{ minHeight: barRowsHeight(data.length) }}
            aria-label={`학습 단계별 콘텐츠 수: ${data.map((d) => `${d.name} ${d.text}`).join(', ')}`}
          >
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 0, right: 130, bottom: 0, left: 0 }}
              accessibilityLayer
            >
              <XAxis type="number" hide domain={[0, 100]} />
              <YAxis
                type="category"
                dataKey="name"
                width={80}
                tickLine={false}
                axisLine={false}
                tick={leftLabel}
              />
              <ChartTooltip cursor={false} content={tipContent} />
              <Bar
                dataKey="share"
                fill="var(--color-share)"
                barSize={8}
                radius={4}
                background={{ fill: C.soft, radius: 4 }}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="text"
                  content={rightLabel(data.map((d) => d.text))}
                />
              </Bar>
            </BarChart>
          </ChartContainer>
          <Note text="단계마다 그 이벤트가 한 번이라도 있는 콘텐츠 수예요. 순서는 따지지 않고, 퍼센트는 시작한 콘텐츠 대비예요. 전체 기간 기준이며 필터는 적용되지 않아요." />
        </>
      )}
    </ChartCard>
  );
}
