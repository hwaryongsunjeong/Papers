'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { WelcomeHero } from './WelcomeHero';
import { WelcomeFeatures } from './WelcomeFeatures';
import { WelcomeTeamUseCases } from './WelcomeTeamUseCases';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import {
  MarketingShell,
  ProductCapture,
  PublicCTA,
} from '@/features/marketing/components/MarketingShell';
export function Welcome() {
  return (
    <MarketingShell>
      <WelcomeHero />
      <div
        className={marketingClassNames('marketWorkflow')}
        aria-label="문서 작업 흐름"
      >
        {[
          'WRITE / 작성',
          'REVIEW / 검토',
          'SHARE / 전달',
          'DISCOVER / 발견',
        ].map((text, i) => (
          <span key={text}>
            <small>0{i + 1}</small>
            {text}
            <ArrowRight size={17} />
          </span>
        ))}
      </div>
      <WelcomeFeatures />
      <section
        className={marketingClassNames('marketSection marketStory')}
        data-reveal
      >
        <div>
          <span className={marketingClassNames('marketEyebrow')}>
            BUILT AROUND YOUR TEAM
          </span>
          <h2>
            같은 공간에서.
            <br />
            각자의 역할로.
          </h2>
          <p>
            프로젝트별 스페이스에 문서와 사람을 모으세요. 작성자는 내용을
            채우고, 리뷰어는 방향을 확인하고, 참조자는 필요한 맥락을 받아봅니다.
          </p>
          <Link href="/about" className={marketingClassNames('marketTextLink')}>
            Papers 더 알아보기 <ArrowRight size={16} />
          </Link>
        </div>
        <ProductCapture src="/images/product/home.jpg" label="스페이스 홈" />
      </section>
      <WelcomeTeamUseCases />
      <PublicCTA />
    </MarketingShell>
  );
}
