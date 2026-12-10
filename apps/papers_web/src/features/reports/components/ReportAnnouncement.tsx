import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const metric =
  'flex items-center gap-2 whitespace-nowrap border-r border-brand-line px-[18px] first:pl-0 last:border-0 last:pr-2';

export function ReportAnnouncement({
  space,
  name,
  score,
  change,
}: {
  space: string;
  name: string;
  score: number;
  change: number;
}) {
  return (
    <Link
      className="-mt-8 mb-6 flex min-h-10 items-center gap-3.5 bg-accent py-2 pr-6 pl-10 text-caption leading-4 text-primary no-underline @max-[1150px]/workspace:m-0 @max-[1150px]/workspace:mb-5 @max-[1150px]/workspace:px-4 @max-[700px]/workspace:mb-3 @max-[700px]/workspace:gap-2 @max-[700px]/workspace:p-2.5"
      href={`/spaces/${encodeURIComponent(space)}/reports/week4`}
    >
      <span className="flex-none rounded-sm bg-primary px-1.5 text-xs font-bold text-white">
        NEW
      </span>
      <b className="font-semibold">{name} 유저 반응 보고서가 도착했어요</b>
      <span className="flex-none text-brand-muted @max-[700px]/workspace:hidden">
        11월 4주
      </span>
      <span className="ml-auto flex items-center text-brand-muted @max-[1150px]/workspace:hidden">
        <span className={metric}>
          추천
          <span
            className="block h-1 w-16 overflow-hidden rounded-sm bg-brand-track"
            aria-hidden="true"
          >
            <i
              className="block h-full bg-primary"
              style={{ width: `${score}%` }}
            />
          </span>
          <b className="text-sm text-foreground">{score}%</b>
        </span>
        <span className={metric}>
          지난주 대비
          <b
            className={cn(
              'text-sm',
              change < 0 ? 'text-[#c2410c]' : 'text-[#15803d]',
            )}
          >
            {change < 0 ? '▼' : '▲'} {Math.abs(change)}%p
          </b>
        </span>
        <span className={metric}>
          주목할 속성 <b className="text-sm text-foreground">최적화 · 버그</b>
        </span>
      </span>
      <ChevronRight
        size={16}
        className="flex-none @max-[1150px]/workspace:ml-auto"
        aria-hidden="true"
      />
    </Link>
  );
}
