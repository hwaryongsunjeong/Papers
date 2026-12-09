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
        'flex shrink-0 items-center gap-3.5 min-h-[68px] py-3 pr-6 pl-5 border-b border-(--pb-border-subtle) max-compact:flex-wrap max-compact:gap-2.5 max-compact:px-4 max-[681px]:grid max-[681px]:grid-cols-[36px_minmax(0,1fr)_auto] max-[681px]:px-0',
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
        'flex flex-1 min-w-0 items-center gap-2.5 text-sm [&>a]:text-muted-foreground [&>a]:shrink-0 [&>span]:text-muted-foreground [&>span]:shrink-0 [&>strong]:truncate [&>strong]:font-semibold max-[681px]:col-[2/-1] max-[681px]:text-caption max-[681px]:gap-1.5',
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
        'inline-flex h-9 shrink-0 items-center text-xs leading-4 px-3 rounded-lg bg-(--pb-draft-bg) text-(--pb-draft-fg) font-semibold whitespace-nowrap data-[status=검토]:bg-(--pb-review-bg) data-[status=검토]:text-(--pb-review-fg) data-[status=검토대기]:bg-(--pb-review-bg) data-[status=검토대기]:text-(--pb-review-fg) data-[status=반려]:bg-(--pb-rejected-bg) data-[status=반려]:text-(--pb-rejected-fg) data-[status=확정]:bg-(--pb-approved-bg) data-[status=확정]:text-(--pb-approved-fg) max-[681px]:col-[1/3] max-[681px]:row-start-2 max-[681px]:justify-self-start max-[681px]:text-xs',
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
        'text-caption text-muted-foreground whitespace-nowrap max-[901px]:text-xs max-[681px]:col-[1/-1] max-[681px]:row-start-3 max-[681px]:[order:initial]',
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
        'flex shrink-0 items-center gap-2 ml-auto [&_button]:h-9 [&>button]:min-w-14 [&>button]:px-4 [&>button]:py-0 [&>button]:rounded-[11px] [&>button]:shadow-none [&>button]:text-sm max-[681px]:col-start-3 max-[681px]:row-start-2',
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
        'grid grid-cols-[minmax(0,1fr)_400px] min-h-[calc(100dvh-108px)] max-compact:grid-cols-[minmax(0,1fr)_340px] max-[901px]:grid-cols-1 min-[1101px]:flex-1 min-[1101px]:min-h-0 min-[1101px]:overflow-hidden',
        !hasSidebar && 'grid-cols-1 max-compact:grid-cols-1',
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
        'px-6 pt-[29px] pb-7 min-h-[calc(100dvh-108px)] bg-muted max-compact:px-5 max-compact:pb-6 max-[901px]:min-h-0 max-[681px]:px-2.5 max-[681px]:py-5 min-[1101px]:min-h-0 min-[1101px]:h-full min-[1101px]:overflow-y-auto min-[1101px]:overscroll-contain',
        className,
      )}
    />
  );
}

export function DocumentReadPaper({
  className,
  ...props
}: ComponentProps<'article'>) {
  return (
    <article
      {...props}
      className={cn(
        'whitespace-normal w-full pt-8 px-8 pb-10 min-h-full mx-auto my-0 border-0 rounded-xl shadow-none [overflow-wrap:anywhere] bg-white max-compact:p-6 max-[681px]:px-4 max-[681px]:py-6 max-[681px]:min-h-0 [&>h2]:text-3xl [&>h2]:leading-[38px] [&>h2]:my-[18px] [&>h2]:font-[750] [&>h2]:text-[#09090b] [&_h2]:[overflow-wrap:anywhere] max-[681px]:[&>h2]:text-2xl max-[681px]:[&>h2]:leading-[34px]',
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
