'use client';
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { motionOk } from '@/lib/motion/use-enter';
export function useFolderMotion() {
  const root = useRef<HTMLElement>(null);
  const papers = useRef<(HTMLSpanElement | null)[]>([]);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const media = gsap.matchMedia();
    media.add(motionOk, () => {
      const context = gsap.context(() => {}, element);
      const animate = context.add('animate', (open: boolean) => {
        papers.current.forEach((paper, i) => {
          if (paper)
            gsap.to(paper, {
              y: open ? [-10, -20, -12][i] : 0,
              rotation: open ? [-8, 0, 8][i] : 0,
              duration: 0.3,
              ease: 'power1.out',
              overwrite: true,
            });
        });
      });
      const enter = () => animate(true);
      const leave = () => animate(element.matches(':focus-within'));
      const blur = (event: FocusEvent) => {
        if (!element.contains(event.relatedTarget as Node | null))
          animate(element.matches(':hover'));
      };
      element.addEventListener('pointerenter', enter);
      element.addEventListener('pointerleave', leave);
      element.addEventListener('focusin', enter);
      element.addEventListener('focusout', blur);
      return () => {
        element.removeEventListener('pointerenter', enter);
        element.removeEventListener('pointerleave', leave);
        element.removeEventListener('focusin', enter);
        element.removeEventListener('focusout', blur);
        context.revert();
      };
    });
    return () => media.revert();
  }, []);
  return { root, papers };
}
