'use client';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { motionOk } from '@/lib/motion/use-enter';
export function Disclosure({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const body = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const element = details.current;
    if (!element) return;
    const media = gsap.matchMedia();
    media.add(motionOk, () => {
      const context = gsap.context(() => {});
      const reveal = context.add('reveal', () => {
        if (element.open)
          gsap.fromTo(
            body.current,
            { opacity: 0, y: -4 },
            {
              opacity: 1,
              y: 0,
              duration: 0.18,
              clearProps: 'opacity,transform',
              overwrite: true,
            },
          );
      });
      const onToggle = () => {
        reveal();
      };
      element.addEventListener('toggle', onToggle);
      return () => {
        element.removeEventListener('toggle', onToggle);
        context.revert();
      };
    });
    return () => media.revert();
  }, []);
  return (
    <details ref={details}>
      <summary>{title}</summary>
      <p ref={body}>{children}</p>
    </details>
  );
}
