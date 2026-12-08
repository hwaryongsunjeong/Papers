'use client';
import { marketingClassNames } from "@/features/marketing/components/marketingStyles";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Brand } from '@/components/common/AuthLayout';

export function PolicyHeader() {
  const path = usePathname();
  return (
    <header className={marketingClassNames("pb-components-policy-page-header")}>
      <Link href="/" aria-label="Papers 홈">
        <Brand />
      </Link>
      <nav aria-label="정책 및 문의">
        {[
          ['/terms', '이용약관'],
          ['/privacy', '개인정보 처리방침'],
          ['/contact', '문의하기'],
          ['/login', '로그인'],
        ].map(([href, label]) => (
          <Link
            key={href}
            href={href}
            aria-current={path === href ? 'page' : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
