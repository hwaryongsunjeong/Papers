import type { ReactNode } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Confidence } from '../utils/analysis';

/** 강좌 로그 화면의 의미 색. 브랜드(와인)와 겹치지 않게 긍정은 청록, 주의는 주황 */
export const tone = {
  brand: '#7a1f2e',
  good: '#3f8a7c',
  goodSoft: '#e6f2ee',
  bad: '#b45317',
  badSoft: '#fbeee3',
  warn: '#b7832f',
  warnSoft: '#f8f0e1',
  track: '#ececf0',
} as const;

export function Panel({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        'min-w-0 rounded-xl border border-border/70 bg-white p-5',
        className,
      )}
    >
      {children}
    </section>
  );
}

/** 영역 제목. 메인 영역이 header 안 p를 작게 바꾸므로 div로 둔다 */
export function SectionTitle({
  id,
  title,
  meta,
  action,
}: {
  id?: string;
  title: string;
  /** 제목 옆 작은 보조 정보 (건수 등) */
  meta?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2
        id={id}
        className="m-0 flex items-baseline gap-2 text-lg font-bold tracking-tight"
      >
        {title}
        {meta && (
          <span className="text-sm font-medium text-muted-foreground">
            {meta}
          </span>
        )}
      </h2>
      {action}
    </div>
  );
}

export function PanelTitle({
  title,
  meta,
  action,
}: {
  title: string;
  meta?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex min-h-7 flex-wrap items-center justify-between gap-2">
      <h3 className="m-0 flex items-baseline gap-1.5 text-sm font-semibold">
        {title}
        {meta && (
          <span className="text-xs font-normal text-muted-foreground">
            {meta}
          </span>
        )}
      </h3>
      {action}
    </div>
  );
}

export type Stat = {
  label: string;
  value: ReactNode;
  unit?: string;
  valueColor?: string;
  /** 숫자 옆 작은 표시(별 등) */
  inline?: ReactNode;
  sub?: ReactNode;
};

/** 요약 지표 띠: 테두리 하나에 칸을 나눠 담는다 */
export function StatStrip({ items }: { items: Stat[] }) {
  return (
    <dl className="m-0 grid grid-cols-2 overflow-hidden rounded-xl border border-border/70 bg-white @min-[760px]/logs:grid-cols-4 @min-[760px]/analysis:grid-cols-4">
      {items.map((item, i) => (
        <div
          key={item.label}
          className={cn(
            'min-w-0 px-5 py-4',
            i % 2 === 1 && 'border-l border-border/70',
            i >= 2 &&
              'border-t border-border/70 @min-[760px]/logs:border-t-0 @min-[760px]/analysis:border-t-0',
            i === 2 &&
              '@min-[760px]/logs:border-l @min-[760px]/analysis:border-l',
          )}
        >
          <dt className="truncate text-xs text-muted-foreground">
            {item.label}
          </dt>
          <dd className="m-0 mt-1 flex items-center gap-2">
            <span
              className="text-[26px] leading-tight font-bold tracking-[-0.02em] tabular-nums"
              style={item.valueColor ? { color: item.valueColor } : undefined}
            >
              {item.value}
              {item.unit && (
                <span className="ml-0.5 text-sm font-semibold tracking-normal text-muted-foreground">
                  {item.unit}
                </span>
              )}
            </span>
            {item.inline}
          </dd>
          {item.sub && (
            <dd className="m-0 mt-0.5 truncate text-xs text-muted-foreground">
              {item.sub}
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

/** 비교 기준과의 차이 배지 */
export function DeltaChip({ value }: { value: number }) {
  const bad = value < 0;
  return (
    <span
      className="rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums"
      style={{
        background: bad ? tone.badSoft : tone.goodSoft,
        color: bad ? tone.bad : tone.good,
      }}
    >
      {value > 0 ? '+' : ''}
      {value}%p
    </span>
  );
}

const confidenceStyle: Record<Confidence, string> = {
  높음: 'bg-[#f6e7ea] text-[#7a1f2e]',
  중간: 'bg-[#f8f0e1] text-[#8a5f1c]',
  낮음: 'bg-[#f0f1f4] text-[#62626b]',
};

export function ConfidenceBadge({ value }: { value: Confidence }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
        confidenceStyle[value],
      )}
    >
      확신도 {value}
    </span>
  );
}

/** 별점. 소수점만큼 별을 채운다 */
export function Stars({ value, size = 13 }: { value: number; size?: number }) {
  const row = (className: string) =>
    [1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        size={size}
        strokeWidth={0}
        className={cn('shrink-0', className)}
      />
    ));
  return (
    <span
      className="relative inline-flex shrink-0"
      style={{ gap: Math.max(1, size / 8) }}
      role="img"
      aria-label={`별점 ${value}점`}
    >
      {row('fill-[#e9e9ee]')}
      <span
        className="absolute inset-y-0 left-0 inline-flex overflow-hidden"
        style={{
          gap: Math.max(1, size / 8),
          width: `${(Math.min(5, Math.max(0, value)) / 5) * 100}%`,
        }}
        aria-hidden
      >
        {row('fill-[#f2a93b]')}
      </span>
    </span>
  );
}

export const formatNumber = (n: number) => n.toLocaleString('ko-KR');
export const formatDate = (iso: string) =>
  iso.slice(0, 10).replaceAll('-', '.');
