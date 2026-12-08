'use client';
import { authClassNames } from '@/features/auth/components/authStyles';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { motionOk } from '@/lib/motion/use-enter';
export function SetupStepNumber({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  const first = useRef<HTMLSpanElement>(null);
  const second = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!active) return;
    const media = gsap.matchMedia();
    media.add(motionOk, () => {
      for (const [i, node] of [first.current, second.current].entries()) {
        const tween = gsap.fromTo(
          node,
          { scale: 1, opacity: 0.65 },
          {
            scale: 2.1,
            opacity: 0,
            duration: 1.8,
            repeatDelay: 0.6,
            repeat: -1,
            ease: 'power1.out',
          },
        );
        if (i) tween.totalTime(1.2);
      }
    });
    return () => media.revert();
  }, [active]);
  const wave =
    'pointer-events-none absolute inset-0 -z-10 rounded-full border border-[#b85d7838] bg-[#b85d782b] opacity-0 motion-reduce:hidden';
  return (
    <span className={authClassNames('administratorStepNumber')}>
      <span ref={first} aria-hidden className={authClassNames(wave)} />
      <span ref={second} aria-hidden className={authClassNames(wave)} />
      {children}
    </span>
  );
}
