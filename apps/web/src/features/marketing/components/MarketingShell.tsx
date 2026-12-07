'use client';
import Image from 'next/image';
import { useEffect, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, CircleHelp } from 'lucide-react';
import { gsap } from 'gsap';
import { usePageGuide } from '@/features/home/model/usePageGuide';
import '@/styles/marketing.css';

export function MarketingShell({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const guide = usePageGuide();
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const context = gsap.context(() => {
      const targets = root.current?.querySelectorAll('[data-reveal]') || [];
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach(({ target, isIntersecting }) => {
            if (!isIntersecting) return;
            gsap.fromTo(
              target,
              { y: 32, opacity: 0 },
              {
                y: 0,
                opacity: 1,
                duration: 0.85,
                ease: 'back.out(1.15)',
                clearProps: 'transform,opacity',
              },
            );
            observer.unobserve(target);
          });
        },
        { threshold: 0.12 },
      );
      targets.forEach((target) => observer.observe(target));
      return () => observer.disconnect();
    }, root);
    return () => context.revert();
  }, [path]);
  return (
    <div className="marketingSite" ref={root}>
      <a className="marketingSkip" href="#public-content">
        본문으로 건너뛰기
      </a>
      <header className="marketingHeader">
        <Link href="/" className="marketingBrand">
          <Image
            width={320}
            height={320}
            src="/images/bird-emblem.webp"
            alt=""
          />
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
        <div className="marketingNavActions">
          <Link href="/login">로그인</Link>
          <Link className="marketButton small" href="/signup">
            시작하기 <ArrowUpRight size={15} />
          </Link>
        </div>
      </header>
      <main id="public-content">{children}</main>
      <footer className="marketingFooter">
        <div>
          <Link href="/" className="marketingBrand">
            <Image
              width={320}
              height={320}
              src="/images/bird-emblem.webp"
              alt=""
            />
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
      <button className="publicGuideButton" onClick={guide}>
        <CircleHelp size={18} /> 알아보기
      </button>
    </div>
  );
}
export function ProductCapture({ src, label }: { src: string; label: string }) {
  return (
    <figure className="productCapture">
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
    <section className="publicCTA" data-reveal>
      <small>MAKE ROOM FOR BETTER WORK</small>
      <h2>
        다음 문서는,
        <br />
        함께 날려보세요.
      </h2>
      <p>좋은 양식으로 시작하고, 팀의 피드백으로 완성하세요.</p>
      <Link className="marketButton light" href="/signup">
        Papers 시작하기 <ArrowUpRight size={18} />
      </Link>
      <span className="ctaOrbit" aria-hidden>
        ✦
      </span>
    </section>
  );
}
