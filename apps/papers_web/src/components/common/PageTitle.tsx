import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
export function PageTitle({ className, ...props }: ComponentProps<'h1'>) {
  return (
    <h1
      {...props}
      data-page-title
      className={cn(
        'm-0 text-2xl font-bold leading-tight tracking-tight sm:text-3xl',
        className,
      )}
    />
  );
}
