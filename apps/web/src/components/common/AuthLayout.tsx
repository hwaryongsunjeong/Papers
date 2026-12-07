import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

import Image from 'next/image';
import { PageHelp } from '@/features/help/components/PageHelp';
export function Layout({
  className,
  children,
  ...props
}: ComponentProps<'main'>) {
  return (
    <main
      {...props}
      className={cn('pb-components-auth-layout-layout', className)}
    >
      {children}
      <PageHelp />
    </main>
  );
}
export function Panel({ className, ...props }: ComponentProps<'aside'>) {
  return (
    <aside
      {...props}
      className={cn('pb-components-auth-layout-panel', className)}
    />
  );
}
export function Right({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      {...props}
      className={cn('pb-components-auth-layout-right', className)}
    />
  );
}
export function Brand() {
  return (
    <strong>
      <Image src="/images/bird-emblem.webp" width={36} height={24} alt="" />
      Papers
    </strong>
  );
}
