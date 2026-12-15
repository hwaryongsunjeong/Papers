'use client';
// 막대형 카드: 행동 유형, 멈춘 진도, 점수 분포, 학습 단계 (shadcn chart + Recharts, ADR-20261212).
import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui';
import {
  columnRows,
  funnelRows,
  typeBarRows,
  type Tip,
} from '../utils/chartData';
import { num } from '../utils/format';
import {
  ChartCard,
  EmptyNote,
  Legend,
  Note,
  Swatch,
  type Span,
} from './ChartCard';
import {
  barRowsBox,
  barRowsHeight,
  C,
  chartBox,
  leftLabel,
  rightLabel,
  strongTick,
  tick,
  tipContent,
} from './ChartFigure';

/** 진도 막대 바탕·채움(강의별 진도율 카드와 함께 쓴다. 차트가 아닌 진행률 표시) */
export const track = 'h-2 overflow-hidden rounded-[4px] bg-muted';
export const fill = 'block h-full rounded-[4px] bg-primary';

const countConfig = {
  value: { label: '건수', color: 'var(--chart-1)' },
} satisfies ChartConfig;

export function TypeBarsCard({
  rows,
  desc,
  note,
}: {
  rows: { label: string; value: number }[];
  desc: string;
  note: string;
}) {
  const data = typeBarRows(rows);
  return (
    <ChartCard id="types" span={4} title="학습 행동 유형별 분포" desc={desc}>
      {!data.length ? (
        <EmptyNote>이 범위에는 학습 기록이 없어요.</EmptyNote>
      ) : (
        <>
          <ChartContainer
            config={countConfig}
            className={barRowsBox}
            style={{ height: barRowsHeight(data.length) }}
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
                fill="var(--color-value)"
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

/** 세로 막대 칸(진도 10% 구간, 점수 5점 구간 등) */
export function Columns({
  bins,
  label,
  tip,
  highlight,
  showValue,
  minHeight = 190,
  name = '칸별 값',
}: {
  bins: number[];
  label: (i: number) => string;
  tip: (n: number, i: number) => Tip;
  highlight: (i: number) => boolean;
  showValue: (n: number, i: number) => boolean;
  minHeight?: number;
  /** 화면 낭독기용 차트 이름 */
  name?: string;
}) {
  const data = columnRows(bins, { label, tip, highlight, showValue });
  return (
    <ChartContainer
      config={countConfig}
      className={chartBox}
      style={{ minHeight }}
      aria-label={`${name}: ${data.map((d) => `${d.label} ${num(d.value)}`).join(', ')}`}
    >
      <BarChart
        data={data}
        margin={{ top: 20, right: 0, bottom: 0, left: 0 }}
        barCategoryGap={4}
        accessibilityLayer
      >
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tick={tick}
          interval={0}
        />
        <YAxis hide domain={[0, (max: number) => Math.max(1, max)]} />
        <ChartTooltip cursor={{ fill: C.soft }} content={tipContent} />
        <Bar
          dataKey="value"
          radius={[4, 4, 2, 2]}
          maxBarSize={30}
          minPointSize={2}
          isAnimationActive={false}
        >
          {data.map((d) => (
            <Cell
              key={d.key}
              fill={d.highlight ? 'var(--color-value)' : C.quiet}
            />
          ))}
          <LabelList
            dataKey="value"
            content={(props) => {
              const {
                x = 0,
                y = 0,
                width = 0,
                index = 0,
              } = props as {
                x?: number;
                y?: number;
                width?: number;
                index?: number;
              };
              const d = data[index];
              const cx = Number(x) + Number(width) / 2;
              if (!d || d.mark === 'none') return null;
              return d.mark === 'dot' ? (
                <circle cx={cx} cy={Number(y) - 8} r={1.5} fill={C.quiet} />
              ) : (
                <text
                  x={cx}
                  y={Number(y) - 6}
                  textAnchor="middle"
                  style={{ ...strongTick, fill: C.ink }}
                >
                  {num(d.value)}
                </text>
              );
            }}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}

export function StalledCard({
  span,
  desc,
  bins,
  near,
  everyValue,
}: {
  span: Span;
  desc: string;
  bins: number[];
  near?: number;
  everyValue?: boolean;
}) {
  const max = Math.max(...bins);
  const title = everyValue
    ? '완료 못 한 콘텐츠는 어디서 멈췄나'
    : '미완료 학습은 어디서 멈추나';
  const unit = everyValue ? '개' : '건';
  return (
    <ChartCard id="stalled" span={span} title={title} desc={desc}>
      {!bins.some(Boolean) ? (
        <EmptyNote>이 범위에는 완료하지 못한 콘텐츠가 없어요.</EmptyNote>
      ) : (
        <>
          <Columns
            name="최고 진도 구간별 미완료"
            bins={bins}
            label={(i) => String(i * 10)}
            tip={(n, i) => ({
              title: `최고 진도 ${i * 10}~${i === 9 ? 99 : i * 10 + 9}%`,
              rows: [{ label: '미완료', value: `${num(n)}${unit}` }],
            })}
            highlight={(i) => i >= 8}
            showValue={(n, i) => !!everyValue || i >= 8 || n === max}
          />
          <Legend>
            <span>
              <Swatch />
              {near == null
                ? '완료 직전(80% 이상)'
                : `완료 직전(80~99%) ${num(near)}건`}
            </span>
            <span>
              <Swatch className="bg-zinc-300" />그 밖의 미완료
            </span>
          </Legend>
        </>
      )}
    </ChartCard>
  );
}

export function ScoreDistCard({
  bins,
  count,
}: {
  bins: number[];
  count: number;
}) {
  return (
    <ChartCard
      id="dist"
      span={4}
      title="퀴즈 점수 분포"
      desc="5점 구간별 제출 횟수"
    >
      {!count ? (
        <EmptyNote>이 범위에 제출한 퀴즈가 없어요.</EmptyNote>
      ) : (
        <Columns
          name="5점 구간별 퀴즈 제출 횟수"
          bins={bins}
          label={(i) => String(55 + i * 5)}
          tip={(n, i) => ({
            title: `${55 + i * 5}~${i === 9 ? 100 : 59 + i * 5}점`,
            rows: [{ label: '제출', value: `${n}회` }],
          })}
          highlight={() => false}
          showValue={() => true}
        />
      )}
    </ChartCard>
  );
}

const shareConfig = {
  share: { label: '시작 대비', color: 'var(--chart-1)' },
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
          <ChartContainer
            config={shareConfig}
            className={barRowsBox}
            style={{ height: barRowsHeight(data.length) }}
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
                barSize={14}
                radius={7}
                background={{ fill: C.soft, radius: 7 }}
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
