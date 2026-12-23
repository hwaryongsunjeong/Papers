'use client';
// 세로 막대 칸 차트: 멈춘 진도, 점수 분포 (shadcn chart + Recharts, ADR-20261212).
import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip } from '@/components/ui';
import { columnRows, type Tip } from '../utils/chartData';
import { softBrand } from '../utils/charts';
import { num } from '../utils/format';
import { scoreBinText } from '../utils/learner';
import { countConfig } from './BarCharts';
import { ChartCard, EmptyNote, Legend, Swatch, type Span } from './ChartCard';
import { C, chartBox, strongTick, tick, tipContent } from './ChartFigure';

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
            <Cell key={d.key} fill={d.highlight ? softBrand : '#858591'} />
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
        <EmptyNote>이 범위에는 완료하지 못한 콘텐츠가 없습니다.</EmptyNote>
      ) : (
        <>
          <Columns
            name="최고 진도 구간별 미완료"
            bins={bins}
            label={(i) => String(i * 10)}
            tip={(n, i) => ({
              title: `최고 진도 ${i * 10}~${i === 9 ? 100 : i * 10 + 9}%`,
              rows: [{ label: '미완료', value: `${num(n)}${unit}` }],
            })}
            highlight={(i) => i >= 8}
            showValue={(n, i) => !!everyValue || i >= 8 || n === max}
          />
          <Legend>
            <span>
              <Swatch style={{ background: softBrand }} />
              {near == null
                ? '완료 직전(80% 이상)'
                : `완료 직전(80% 이상) ${num(near)}건`}
            </span>
            <span>
              <Swatch className="bg-[#858591]" />그 밖의 미완료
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
        <EmptyNote>이 범위에 제출한 퀴즈가 없습니다.</EmptyNote>
      ) : (
        <Columns
          name="5점 구간별 퀴즈 제출 횟수"
          bins={bins}
          label={(i) => scoreBinText(i).axis}
          tip={(n, i) => ({
            title: scoreBinText(i).title,
            rows: [{ label: '제출', value: `${n}회` }],
          })}
          highlight={() => false}
          showValue={() => true}
        />
      )}
    </ChartCard>
  );
}
