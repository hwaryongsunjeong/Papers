'use client';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';
export function Motion({
  children,
  scene,
  className,
}: {
  children: ReactNode;
  scene: string;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add(
      '(prefers-reduced-motion: no-preference)',
      () => {
        if (!root.current) return;
        const targets = root.current.querySelectorAll('[data-motion]');
        if (targets.length)
          gsap.from(targets, {
            y: 13,
            opacity: 0,
            duration: 0.44,
            stagger: 0.065,
            ease: 'power3.out',
            clearProps: 'opacity,transform',
          });
      },
      root,
    );
    return () => media.revert();
  }, [scene]);
  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
