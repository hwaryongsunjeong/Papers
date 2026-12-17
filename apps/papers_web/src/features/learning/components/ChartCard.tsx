import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';
import { cn } from '@/lib/utils';

// 대시보드 12열 그리드. 화면(본문 컨테이너)이 1000px 아래면 한 줄에 카드 하나.
const spans = {
  4: '@min-[1000px]/learning:col-span-4',
  5: '@min-[1000px]/learning:col-span-5',
  7: '@min-[1000px]/learning:col-span-7',
  8: '@min-[1000px]/learning:col-span-8',
  12: '@min-[1000px]/learning:col-span-12',
} as const;
export type Span = keyof typeof spans;

/** 카드 틀. 강좌 로그 Panel처럼 옅은 테두리만 두고 그림자는 쓰지 않는다 */
export const cardBox = 'rounded-xl border border-border/70 bg-card';

export function ChartGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-stretch gap-4 @min-[1000px]/learning:grid-cols-12">
      {children}
    </div>
  );
}

export function ChartCard({
  id,
  span,
  title,
  desc,
  action,
  className,
  children,
}: {
  id: string;
  span: Span;
  title: ReactNode;
  desc?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`ld-${id}`}
      className={cn(
        cardBox,
        'flex min-w-0 flex-col gap-3.5 px-5 py-[18px]',
        spans[span],
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3
            id={`ld-${id}`}
            className="text-[15px] font-semibold tracking-[-0.01em]"
          >
            {title}
          </h3>
          {desc && (
            <p className="mt-0.5 text-[13px] text-muted-foreground">{desc}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** 차트 아래 설명. 60자를 넘으면 ⓘ 아이콘 + 첫 문장만 보이고 전체는 아이콘에 마우스를 올리면 보인다. */
export function Note({
  text,
  children,
  className,
}: {
  text: string;
  children?: ReactNode;
  className?: string;
}) {
  const first = text.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? text;
  const long = text.length > 60 && first.length < text.length;
  return (
    <p className={cn('text-[13px] text-muted-foreground', className)}>
      {long && <InfoIcon tip={text} />}
      {long ? first : text}
      {children}
    </p>
  );
}

/** 차트 밖 요소의 툴팁(shadcn Tooltip). 마우스를 올리거나 키보드로 포커스하면 열린다 */
export function HoverTip({
  tip,
  children,
}: {
  tip: string;
  children: ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent className="break-keep">{tip}</TooltipContent>
    </Tooltip>
  );
}

export function InfoIcon({
  tip,
  label = '자세한 설명',
}: {
  tip: string;
  label?: string;
}) {
  return (
    <HoverTip tip={tip}>
      <span
        tabIndex={0}
        role="img"
        aria-label={`${label}: ${tip}`}
        className="mr-1.5 inline-grid cursor-help place-items-center rounded-full align-[-3px] text-muted-foreground hover:text-foreground focus-visible:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Info size={16} aria-hidden />
      </span>
    </HoverTip>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="text-[13px] text-muted-foreground">{children}</p>;
}

/** 범례 칸 */
export function Swatch({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <i
      className={cn(
        'mr-1.5 inline-block size-2.5 rounded-[3px] bg-primary align-[-1px]',
        className,
      )}
      style={style}
    />
  );
}
export function Legend({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap gap-3.5 text-xs text-muted-foreground',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * 토글 묶음(일별·주별·월별 등). 선택 상태는 aria-pressed.
 * 배경·테두리·높이를 직접 정한다: 문서 대화상자 안(workspace Surface)은 data-slot 없는
 * button에 흰 배경·테두리·최소 높이 38px을 기본으로 주기 때문이다.
 */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex gap-0.5 rounded-[9px] border border-border bg-muted p-0.5"
    >
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
          className="min-h-0 rounded-[7px] border-0 bg-transparent px-[11px] py-1 text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-[0_0_0_1px_var(--pb-border)]"
        >
          {text}
        </button>
      ))}
    </div>
  );
}
