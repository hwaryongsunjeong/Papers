import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Surface({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div {...props} className={cn('pb-workspace-styles-surface', className)} />
  );
}
