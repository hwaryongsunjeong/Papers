'use client';
// 막대형 카드: 행동 유형, 멈춘 진도, 점수 분포, 학습 단계.

import { cn } from '@/lib/utils';

import { num, pct } from '../utils/format';
import {
  ChartCard,
  EmptyNote,
  Legend,
  Note,
  Swatch,
  type Span,
} from './ChartCard';

/** 진도 막대 바탕·채움(강의별 진도율 카드와 함께 쓴다) */
export const track = 'h-2 overflow-hidden rounded-[4px] bg-muted';
export const fill = 'block h-full rounded-[4px] bg-primary';

/** 가로 막대 목록 [이름 | 막대 | 값] */
function BarRows({
  rows,
  cols,
}: {
  rows: { label: string; width: number; value: string; tip: string }[];
  cols: string;
}) {
  return (
    <div className="grid gap-3">
      {rows.map((r) => (
        <div
          key={r.label}
          data-tip={r.tip}
          className={cn('grid items-center gap-2.5 text-[13px]', cols)}
        >
          <span>{r.label}</span>
          <span className={track}>
            <i className={fill} style={{ width: `${r.width}%` }} />
          </span>
          <b className="text-right font-semibold whitespace-nowrap tabular-nums">
            {r.value}
          </b>
        </div>
      ))}
    </div>
  );
}

export function TypeBarsCard({
  rows,
  desc,
  note,
}: {
  rows: { label: string; value: number }[];
  desc: string;
  note: string;
}) {
  const total = rows.reduce((s, r) => s + r.value, 0),
    max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ChartCard id="types" span={4} title="학습 행동 유형별 분포" desc={desc}>
      {!total ? (
        <EmptyNote>이 범위에는 학습 기록이 없어요.</EmptyNote>
      ) : (
        <>
          <BarRows
            cols="grid-cols-[72px_minmax(0,1fr)_112px]"
            rows={rows.map((r) => ({
              label: r.label,
              width: (r.value / max) * 100,
              value: `${num(r.value)}건 · ${pct(r.value / total, 0)}`,
              tip: `${r.label}: ${num(r.value)}건 · 전체의 ${pct(r.value / total)}`,
            }))}
          />
          <Note text={note} />
        </>
      )}
    </ChartCard>
  );
}

/** 세로 막대 10칸(진도 10% 구간, 점수 5점 구간 등) */
export function Columns({
  bins,
  label,
  tip,
  highlight,
  showValue,
  minHeight = 190,
}: {
  bins: number[];
  label: (i: number) => string;
  tip: (n: number, i: number) => string;
  highlight: (i: number) => boolean;
  showValue: (n: number, i: number) => boolean;
  minHeight?: number;
}) {
  const max = Math.max(1, ...bins);
  return (
    <div
      className="grid flex-1 auto-cols-[minmax(0,1fr)] grid-flow-col gap-1"
      style={{ minHeight }}
    >
      {bins.map((n, i) => (
        <div
          key={i}
          data-tip={tip(n, i)}
          className="grid grid-rows-[18px_1fr_auto] items-end justify-items-center gap-1.5"
        >
          <em className="text-xs font-semibold not-italic tabular-nums">
            {showValue(n, i) ? (
              n ? (
                num(n)
              ) : (
                <b className="mb-[7px] block size-[3px] rounded-full bg-zinc-300" />
              )
            ) : (
              ''
            )}
          </em>
          <i
            className={cn(
              'block min-h-0.5 w-[min(100%,30px)] rounded-t-[4px] rounded-b-[2px]',
              highlight(i) ? 'bg-primary' : 'bg-zinc-300',
            )}
            style={{ height: `${(n / max) * 100}%` }}
          />
          <span className="text-xs text-muted-foreground tabular-nums">
            {label(i)}
          </span>
        </div>
      ))}
    </div>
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
            bins={bins}
            label={(i) => String(i * 10)}
            tip={(n, i) =>
              `최고 진도 ${i * 10}~${i === 9 ? 99 : i * 10 + 9}%: ${num(n)}${unit}`
            }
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
          bins={bins}
          label={(i) => String(55 + i * 5)}
          tip={(n, i) =>
            `${55 + i * 5}~${i === 9 ? 100 : 59 + i * 5}점: ${n}회`
          }
          highlight={() => false}
          showValue={() => true}
        />
      )}
    </ChartCard>
  );
}

const FUNNEL = ['강의 시작', '영상 시작', '퀴즈 제출', '강의 완료'];
export function FunnelCard({ funnel }: { funnel: readonly number[] }) {
  const base = funnel[0];
  return (
    <ChartCard
      id="funnel"
      span={7}
      title="학습 단계 흐름"
      desc="단계에 도달한 콘텐츠 수"
    >
      {!base ? (
        <EmptyNote>이 학습자가 시작한 콘텐츠가 없어요.</EmptyNote>
      ) : (
        <>
          <div className="grid gap-3">
            {FUNNEL.map((name, i) => {
              const share = Math.round((funnel[i] / base) * 100);
              return (
                <div
                  key={name}
                  data-tip={`${name}: ${funnel[i]}개 콘텐츠 · 시작한 콘텐츠의 ${share}%`}
                  className="grid grid-cols-[70px_1fr_120px] items-center gap-2.5 text-[13px]"
                >
                  <span>{name}</span>
                  <span className="h-3.5 overflow-hidden rounded-[7px] bg-muted">
                    <i
                      className="block h-full rounded-[7px] bg-primary"
                      style={{ width: `${share}%` }}
                    />
                  </span>
                  <b className="text-right font-semibold">
                    {funnel[i]}개 · {share}%
                  </b>
                </div>
              );
            })}
          </div>
          <Note text="단계마다 그 이벤트가 한 번이라도 있는 콘텐츠 수예요. 순서는 따지지 않고, 퍼센트는 시작한 콘텐츠 대비예요. 전체 기간 기준이며 필터는 적용되지 않아요." />
        </>
      )}
    </ChartCard>
  );
}
