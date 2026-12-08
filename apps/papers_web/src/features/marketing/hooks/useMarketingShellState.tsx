'use client';

import { useEffect, useRef, type ReactNode } from 'react';

import { usePathname } from 'next/navigation';

import { gsap } from 'gsap';
import { usePageGuide } from '@/features/home/hooks/usePageGuide';

export function useMarketingShellState({ children }: { children: ReactNode }) {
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
  
 return { children, root, path, guide };
}
export type MarketingShellState = ReturnType<typeof useMarketingShellState>;
