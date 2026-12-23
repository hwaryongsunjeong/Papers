'use client';
// 구성비 차트: 강의별 활동 트리맵, 완료 도넛 (shadcn chart + Recharts, ADR-20261212).
import { Cell, Label, Pie, PieChart, Treemap } from 'recharts';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui';
import { donutRows, treemapRows, type Tip } from '../utils/chartData';
import { heatTone, softBrand } from '../utils/charts';
import { num, pct } from '../utils/format';
import { ChartCard, EmptyNote, Note } from './ChartCard';
import { C, chartBox, tipContent } from './ChartFigure';

const treemapConfig = {
  size: { label: '이벤트 비중', color: 'var(--chart-1)' },
} satisfies ChartConfig;

type Box = {
  name: string;
  size: number;
  share: number;
  heat: number;
  count: number;
  tip: Tip;
  /** 정형 문서용 색 범위. 대시보드보다 좁혀 한 페이지에서 튀지 않게 한다 */
  soft: boolean;
};

/** 트리맵 상자 하나. 상자 사이 간격 4px(테두리 2px씩)·모서리 8px은 캘린더·히트맵과 같다 */
function TreemapBox(props: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  depth?: number;
  name?: string;
  share?: number;
  heat?: number;
  soft?: boolean;
}) {
  const { x = 0, y = 0, width = 0, height = 0, depth = 1 } = props;
  if (depth < 1 || width <= 0 || height <= 0) return <g />;
  const heat = props.heat ?? 0;
  const tone = heatTone(props.soft ? 0.08 + heat * 0.78 : heat);
  const chars = Math.floor((width - 16) / 12);
  const name = props.name ?? '';
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={8}
        fill={tone.background}
        stroke={C.card}
        strokeWidth={2}
      />
      {width > 60 && height > 38 && (
        <text
          x={x + 8}
          y={y + 18}
          style={{
            fontSize: 12,
            fill: tone.color,
          }}
        >
          {name.length > chars ? name.slice(0, chars - 1) + '…' : name}
          <tspan x={x + 8} dy={17} style={{ fontSize: 13, fontWeight: 700 }}>
            {pct(props.share)}
          </tspan>
        </text>
      )}
    </g>
  );
}

/**
 * 비중 트리맵 그림 부분. 강의별 인원에 비례하는 면적.
 * 학습 로그 통합본에 사용한다.
 */
export function ShareTreemap({
  rows,
  name,
  countLabel,
  unit,
  minHeight = 364,
  height,
  soft = false,
}: {
  rows: { label: string; value: number }[];
  /** 화면 낭독기용 차트 이름 */
  name: string;
  /** 툴팁의 값 이름(예: 이벤트) */
  countLabel: string;
  unit: string;
  minHeight?: number;
  /** 고정 높이. 카드처럼 남은 높이를 채우지 않는 틀(정형 문서)에서 준다 */
  height?: number;
  /** 정형 문서용 색 범위(대시보드보다 좁다) */
  soft?: boolean;
}) {
  const data: Box[] = treemapRows(rows).map((r) => ({
    name: r.name,
    size: r.size,
    share: r.share,
    heat: r.heat,
    count: r.value,
    soft,
    tip: {
      title: r.name,
      rows: [
        { label: countLabel, value: `${num(r.value)}${unit}` },
        { label: '전체 대비', value: pct(r.share) },
      ],
    },
  }));
  const label = data.map((b) => `${b.name} ${pct(b.share)}`).join(', ');
  return (
    <ChartContainer
      config={treemapConfig}
      className={chartBox}
      style={{ minHeight, height }}
      aria-label={`${name}: ${label}`}
    >
      <Treemap
        data={data}
        dataKey="size"
        nameKey="name"
        aspectRatio={7 / 4}
        isAnimationActive={false}
        content={<TreemapBox />}
      >
        <ChartTooltip cursor={false} content={tipContent} />
      </Treemap>
    </ChartContainer>
  );
}

/** 고정 크기 셀로 소규모 강의도 비교할 수 있도록 한다. */
export function TreemapCard({
  rows,
  note,
}: {
  rows: { label: string; value: number }[];
  desc: string;
  note: string;
  minHeight?: number;
}) {
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const total = sorted.reduce((n, r) => n + r.value, 0);
  const peak = sorted[0]?.value ?? 0;
  return (
    <ChartCard
      id="treemap"
      span={7}
      title="강의별 활동 비중"
      desc="강의별 학습 활동 건수 및 비중"
    >
      {!total ? (
        <EmptyNote>이 기간에는 학습 기록이 없습니다.</EmptyNote>
      ) : (
        <div className="@container flex flex-1 flex-col gap-4">
          <ul className="m-0 grid flex-1 list-none auto-rows-fr grid-cols-[repeat(auto-fit,minmax(min(140px,100%),1fr))] gap-2 p-0">
            {sorted.map(({ label, value }, i) => {
              const share = value / total;
              return (
                <li
                  key={i}
                  style={heatTone(Math.sqrt(value / peak))}
                  className="flex min-h-24 min-w-0 flex-col justify-between gap-3 rounded-xl p-3 @min-[460px]:p-4"
                >
                  <span
                    title={label}
                    className="truncate text-[13px] leading-5 font-semibold"
                  >
                    {label}
                  </span>
                  <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 tabular-nums">
                    <strong className="text-lg leading-6 font-bold">
                      {share > 0 && share < 0.001 ? '<0.1%' : pct(share)}
                    </strong>
                    <span className="text-xs">{num(value)}건</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              강의 {num(sorted.length)}개 · 활동 {num(total)}건
            </span>
            <span className="inline-flex items-center gap-1">
              적음
              {[0, 0.25, 0.5, 0.75, 1].map((v) => (
                <i
                  aria-hidden
                  key={v}
                  className="size-2.5 rounded-sm"
                  style={heatTone(v)}
                />
              ))}
              많음
            </span>
          </div>
          {note && <Note text={note} />}
        </div>
      )}
    </ChartCard>
  );
}

const donutConfig = {
  done: { label: '완료', color: softBrand },
  rest: { label: '완료 기록 없음', color: 'var(--pb-border)' },
} satisfies ChartConfig;

/** 강의 완료 현황(도넛): 위에서 시계 방향으로 완료 비율 */
export function DonutCard({
  done,
  total,
  desc,
  unit,
  note,
}: {
  done: number;
  total: number;
  desc: string;
  unit: string;
  note: string;
}) {
  const rate = total ? done / total : 0;
  const data = donutRows(done, total, unit);
  return (
    <ChartCard id="donut" span={5} title="강의 완료 현황" desc={desc}>
      {!total ? (
        <EmptyNote>이 범위에는 학습 기록이 없습니다.</EmptyNote>
      ) : (
        <div className="grid justify-items-center gap-3.5 py-1">
          <ChartContainer
            config={donutConfig}
            className="aspect-square w-full max-w-60"
            aria-label={`콘텐츠 완료 비율 ${pct(rate, 2)} · 완료 ${num(done)} / 관측 ${num(total)}${unit}`}
          >
            <PieChart accessibilityLayer>
              <ChartTooltip cursor={false} content={tipContent} />
              <Pie
                data={data}
                dataKey="value"
                nameKey="key"
                innerRadius="60%"
                outerRadius="86%"
                startAngle={90}
                endAngle={-270}
                minAngle={done ? 1 : 0}
                stroke="none"
                isAnimationActive={false}
              >
                {data.map((d) => (
                  <Cell key={d.key} fill={`var(--color-${d.key})`} />
                ))}
                <Label
                  value={pct(rate, 2)}
                  position="center"
                  style={{ fontSize: 30, fontWeight: 700, fill: C.ink }}
                />
              </Pie>
            </PieChart>
          </ChartContainer>
          <div className="grid justify-items-center gap-1 text-[13px] text-secondary-foreground tabular-nums">
            <span>
              완료 <b className="text-foreground">{num(done)}</b> / 관측{' '}
              <b className="text-foreground">{num(total)}</b>
              {unit}
            </span>
            <span>
              완료 기록 없음{' '}
              <b className="text-foreground">{num(total - done)}</b>
              {unit}
            </span>
          </div>
          <Note text={note} className="text-center" />
        </div>
      )}
    </ChartCard>
  );
}
