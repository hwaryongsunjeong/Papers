import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

import Link from 'next/link';
export function TextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      className={cn(
        'font-semibold text-primary no-underline hover:underline',
        className,
      )}
    />
  );
}
