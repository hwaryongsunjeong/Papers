import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function DocumentReadHeader({
  className,
  ...props
}: ComponentProps<'header'>) {
  return (
    <header
      {...props}
      className={cn(
        'flex shrink-0 items-center gap-3.5 min-h-[68px] py-3 pr-6 pl-5 border-b border-(--pb-border-subtle) @max-[1200px]/workspace:flex-wrap @max-[1200px]/workspace:gap-2.5 @max-[1200px]/workspace:px-4 @max-[700px]/workspace:grid @max-[700px]/workspace:grid-cols-[36px_minmax(0,1fr)_auto] @max-[700px]/workspace:px-0',
        className,
      )}
    />
  );
}

export function DocumentBreadcrumb({
  className,
  ...props
}: ComponentProps<'nav'>) {
  return (
    <nav
      {...props}
      className={cn(
        'flex flex-1 min-w-0 items-center gap-2.5 text-sm [&>a]:text-muted-foreground [&>a]:shrink-0 [&>span]:text-muted-foreground [&>span]:shrink-0 [&>strong]:min-w-0 [&>strong]:truncate [&>strong]:font-semibold @max-[700px]/workspace:col-[2/-1] @max-[700px]/workspace:text-caption @max-[700px]/workspace:gap-1.5',
        className,
      )}
    />
  );
}

export function DocumentStatus({
  className,
  ...props
}: ComponentProps<'span'>) {
  return (
    <span
      {...props}
      className={cn(
        'inline-flex h-9 shrink-0 items-center text-xs leading-4 px-3 rounded-lg bg-(--pb-draft-bg) text-(--pb-draft-fg) font-semibold whitespace-nowrap data-[status=검토]:bg-(--pb-review-bg) data-[status=검토]:text-(--pb-review-fg) data-[status=검토대기]:bg-(--pb-review-bg) data-[status=검토대기]:text-(--pb-review-fg) data-[status=반려]:bg-(--pb-rejected-bg) data-[status=반려]:text-(--pb-rejected-fg) data-[status=확정]:bg-(--pb-approved-bg) data-[status=확정]:text-(--pb-approved-fg) @max-[700px]/workspace:col-[1/3] @max-[700px]/workspace:row-start-2 @max-[700px]/workspace:justify-self-start @max-[700px]/workspace:text-xs',
        className,
      )}
    />
  );
}

export function DocumentMetadata({
  className,
  ...props
}: ComponentProps<'span'>) {
  return (
    <span
      {...props}
      className={cn(
        'text-caption text-muted-foreground whitespace-nowrap @max-[1000px]/workspace:text-xs @max-[700px]/workspace:col-[1/-1] @max-[700px]/workspace:row-start-3 @max-[700px]/workspace:[order:initial]',
        className,
      )}
    />
  );
}

export function DocumentHeaderActions({
  className,
  ...props
}: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      className={cn(
        'flex shrink-0 items-center gap-2 ml-auto [&_button]:h-9 [&>button]:min-w-14 [&>button]:px-4 [&>button]:py-0 [&>button]:rounded-[11px] [&>button]:shadow-none [&>button]:text-sm @max-[700px]/workspace:col-start-3 @max-[700px]/workspace:row-start-2',
        className,
      )}
    />
  );
}

export function DocumentReadLayout({
  className,
  hasSidebar = true,
  ...props
}: ComponentProps<'div'> & { hasSidebar?: boolean }) {
  return (
    <div
      {...props}
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_400px] min-h-[calc(100dvh-108px)] @max-[1200px]/workspace:grid-cols-[minmax(0,1fr)_340px] @max-[1000px]/workspace:block @max-[1000px]/workspace:shrink-0 @min-[1000px]/workspace:flex-1 @min-[1000px]/workspace:min-h-0 @min-[1000px]/workspace:overflow-hidden',
        !hasSidebar && 'grid-cols-1 @max-[1200px]/workspace:grid-cols-1',
        className,
      )}
    />
  );
}

export function DocumentReadStage({
  className,
  ...props
}: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      className={cn(
        'px-6 pt-[29px] pb-7 min-h-[calc(100dvh-108px)] bg-muted @max-[1200px]/workspace:px-5 @max-[1200px]/workspace:pb-6 @max-[1000px]/workspace:min-h-0 @max-[700px]/workspace:px-2.5 @max-[700px]/workspace:py-5 @min-[1000px]/workspace:min-h-0 @min-[1000px]/workspace:h-full @min-[1000px]/workspace:overflow-y-auto @min-[1000px]/workspace:overscroll-contain',
        className,
      )}
    />
  );
}

/** 문서 용지. 실제 문서(A4 794px + 여백) 비율에 맞춰 최대 880px로 가운데 둔다. */
export function DocumentReadPaper({
  className,
  ...props
}: ComponentProps<'article'>) {
  return (
    <article
      {...props}
      className={cn(
        'whitespace-normal w-full max-w-[880px] pt-8 px-8 pb-10 min-h-full mx-auto my-0 border-0 rounded-xl shadow-none [overflow-wrap:anywhere] bg-white @max-[1200px]/workspace:p-6 @max-[700px]/workspace:px-4 @max-[700px]/workspace:py-6 @max-[700px]/workspace:min-h-0 [&>h2]:text-3xl [&>h2]:leading-[38px] [&>h2]:my-[18px] [&>h2]:font-[750] [&>h2]:text-[#09090b] [&_h2]:[overflow-wrap:anywhere] @max-[700px]/workspace:[&>h2]:text-2xl @max-[700px]/workspace:[&>h2]:leading-[34px]',
        className,
      )}
    />
  );
}

export function DocumentTypeBadge({
  className,
  ...props
}: ComponentProps<'span'>) {
  return (
    <span
      {...props}
      className={cn(
        "inline-flex rounded-lg text-caption leading-[18px] py-[3px] px-[9px] bg-muted text-muted-foreground data-[type='개선_보고']:bg-(--pb-improvement-bg) data-[type='개선_보고']:text-(--pb-improvement-fg)",
        className,
      )}
    />
  );
}

export function DocumentToast({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      {...props}
      className={cn(
        'fixed bottom-7 left-1/2 -translate-x-1/2 max-w-[calc(100vw-32px)] py-3 px-5 rounded-xl bg-foreground text-white text-base z-60',
        className,
      )}
    />
  );
}

export function DocumentError({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      {...props}
      className={cn('text-sm leading-5 text-primary mt-3 mb-0', className)}
    />
  );
}

export function DocumentHistory({
  className,
  ...props
}: ComponentProps<'details'>) {
  return (
    <details
      {...props}
      className={cn(
        'w-[min(820px,calc(100%_-_32px))] mt-4 mx-auto mb-0 [&_p]:my-2',
        className,
      )}
    />
  );
}
