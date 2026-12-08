
import { authClassNames } from "@/features/auth/components/authStyles";
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

import Image from 'next/image';
import { logoMark } from '@/components/common/papersLogo';
import { PageHelp } from '@/features/help/components/PageHelp';
export function Layout({
  className,
  children,
  ...props
}: ComponentProps<'main'>) {
  return (
    <main
      {...props}
      className={authClassNames(cn('pb-components-auth-layout-layout', className))}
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
      className={authClassNames(cn('pb-components-auth-layout-panel', className))}
    />
  );
}
export function Right({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      {...props}
      className={authClassNames(cn('pb-components-auth-layout-right', className))}
    />
  );
}
export function Brand() {
  return (
    <strong style={{ fontFamily: 'var(--pb-font-serif)' }}>
      <Image {...logoMark} alt="" style={{ height: 28, width: 'auto' }} />
      Papers
    </strong>
  );
}
