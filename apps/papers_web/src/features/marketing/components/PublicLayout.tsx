'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { WorkspacePrimary } from '@/features/workspace/components/WorkspacePrimitives';

import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

import { type ReactNode } from 'react';

import { Brand } from '@/components/common/AuthLayout';
export function Site({ className, ...props }: ComponentProps<'main'>) {
  return (
    <main
      {...props}
      className={marketingClassNames(cn('publicSite', className))}
    />
  );
}
export function Public({
  children,
  wide = false,
  lightFooter = false,
}: {
  children: ReactNode;
  wide?: boolean;
  lightFooter?: boolean;
}) {
  return (
    <Site>
      <header>
        <Link href="/">
          <Brand />
        </Link>
        <nav>
          {[
            ['문의하기', '/contact'],
            ['요금제', '/pricing'],
            ['로그인', '/login'],
          ].map(([n, u]) => (
            <Link key={u} href={u}>
              {n}
            </Link>
          ))}
          <WorkspacePrimary>
            <Link className={marketingClassNames('btn primary')} href="/signup">
              시작하기
            </Link>
          </WorkspacePrimary>
        </nav>
      </header>
      <div className={marketingClassNames(wide ? undefined : 'wrap')}>
        {children}
      </div>
      <footer
        className={marketingClassNames(lightFooter ? 'lightFooter' : undefined)}
      >
        © 2026 Papers
        <nav>
          <Link href="/terms">이용약관</Link>
          <Link href="/privacy">개인정보 처리방침</Link>
          <Link href="/contact">문의하기</Link>
        </nav>
      </footer>
    </Site>
  );
}
