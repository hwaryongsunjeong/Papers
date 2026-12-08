'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import Image from 'next/image';
import { logoMark } from '@/components/common/papersLogo';

import Link from 'next/link';

import { ArrowUpRight, CircleHelp } from 'lucide-react';

import type { MarketingShellState } from '../hooks/useMarketingShellState';
export function MarketingSiteLayout(model: MarketingShellState) {
  const { children, root, path, guide } = model;
  return (
    <div className={marketingClassNames('marketingSite')} ref={root}>
      <a
        className={marketingClassNames('marketingSkip')}
        href="#public-content"
      >
        본문으로 건너뛰기
      </a>
      <header className={marketingClassNames('marketingHeader')}>
        <Link href="/" className={marketingClassNames('marketingBrand')}>
          <Image {...logoMark} alt="" />
          Papers<span>®</span>
        </Link>
        <nav aria-label="주 메뉴">
          {[
            ['소개', '/about'],
            ['사용 가이드', '/guide'],
            ['요금제', '/pricing'],
          ].map(([label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className={marketingClassNames('marketingNavActions')}>
          <Link href="/login">로그인</Link>
          <Link
            className={marketingClassNames('marketButton small')}
            href="/signup"
          >
            시작하기 <ArrowUpRight size={15} />
          </Link>
        </div>
      </header>
      <main id="public-content">{children}</main>
      <footer className={marketingClassNames('marketingFooter')}>
        <div>
          <Link href="/" className={marketingClassNames('marketingBrand')}>
            <Image {...logoMark} alt="" />
            Papers
          </Link>
          <p>팀의 생각이, 다음 행동이 되는 곳.</p>
          <small>© 2026 Papers. All rights reserved.</small>
        </div>
        <div>
          <b>제품</b>
          <Link href="/about">Papers 소개</Link>
          <Link href="/pricing">요금제</Link>
          <Link href="/preview/home">화면 둘러보기</Link>
        </div>
        <div>
          <b>도움말</b>
          <Link href="/guide">사용 가이드</Link>
          <Link href="/contact">문의하기</Link>
          <button onClick={guide}>이 페이지 알아보기</button>
        </div>
        <div>
          <b>정책</b>
          <Link href="/terms">이용약관</Link>
          <Link href="/privacy">개인정보 처리방침</Link>
        </div>
      </footer>
      <button
        className={marketingClassNames('publicGuideButton')}
        onClick={guide}
      >
        <CircleHelp size={18} /> 알아보기
      </button>
    </div>
  );
}
