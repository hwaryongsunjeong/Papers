'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import Image from 'next/image';

import Link from 'next/link';

import { ArrowUpRight } from 'lucide-react';

export function ProductCapture({ src, label }: { src: string; label: string }) {
  return (
    <figure className={marketingClassNames('productCapture')}>
      <div>
        <span />
        <span />
        <span />
        <small>Papers · {label}</small>
      </div>
      <Image
        src={src}
        alt={'Papers ' + label + ' 실제 화면'}
        width={1920}
        height={1080}
        loading="lazy"
      />
      <figcaption>{label} · 제품 미리보기</figcaption>
    </figure>
  );
}
export function PublicCTA() {
  return (
    <section className={marketingClassNames('publicCTA')} data-reveal>
      <small>MAKE ROOM FOR BETTER WORK</small>
      <h2>
        다음 문서는,
        <br />
        함께 날려보세요.
      </h2>
      <p>좋은 양식으로 시작하고, 팀의 피드백으로 완성하세요.</p>
      <Link
        className={marketingClassNames('marketButton light')}
        href="/signup"
      >
        Papers 시작하기 <ArrowUpRight size={18} />
      </Link>
      <span className={marketingClassNames('ctaOrbit')} aria-hidden>
        ✦
      </span>
    </section>
  );
}
