import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
export function Shape({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      className={cn(
        'max-w-full shrink-0 rounded-md bg-foreground/[.075]',
        className,
      )}
    />
  );
}
export function SkeletonTitle({
  subtitle = false,
  className,
}: {
  subtitle?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('space-y-2', className)} data-skeleton-region="title">
      <Shape className="h-[32.5px] w-52" />
      {subtitle && <Shape className="h-[22px] w-96" />}
    </div>
  );
}
export function TextLines({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: lines }, (_, i) => (
        <Shape key={i} className={cn('h-3', i === lines - 1 && 'w-2/3')} />
      ))}
    </div>
  );
}
export function FilterBar({ count = 2 }: { count?: number }) {
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      data-skeleton-region="filters"
    >
      <Shape className="h-10 w-full sm:w-80" />
      {Array.from({ length: count }, (_, i) => (
        <Shape key={i} className="h-10 w-28" />
      ))}
      <Shape className="ml-auto h-10 w-20" />
    </div>
  );
}
export function ListRows({ count = 4 }: { count?: number }) {
  return (
    <div className="divide-y divide-border/60">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex min-h-12 items-center gap-3 py-2">
          <Shape className="size-5" />
          <div className="flex-1 space-y-2">
            <Shape className="h-3 w-3/4" />
            <Shape className="h-3 w-24" />
          </div>
          <Shape className="h-6 w-8" />
        </div>
      ))}
    </div>
  );
}
export function MiniCalendarSkeleton() {
  return (
    <div className="rounded-xl border border-border/70 bg-[#faf8f8] p-3">
      <div className="mb-3 flex h-12 items-center justify-between rounded-lg bg-white px-1">
        <Shape className="size-8" />
        <Shape className="h-4 w-24" />
        <Shape className="size-8" />
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {Array.from({ length: 7 }, (_, i) => (
          <div
            key={i}
            className="grid h-[22.5px] place-items-start justify-center"
          >
            <Shape className="size-3" />
          </div>
        ))}
        {Array.from({ length: 42 }, (_, i) => (
          <div
            key={i}
            className="grid size-8 place-items-center justify-self-center"
          >
            <Shape className="size-3 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
