'use client';
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { motionOk } from '@/lib/motion/use-enter';
export function useModelCardMotion(model: string) {
  const name = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add(motionOk, () => {
      gsap.fromTo(
        name.current,
        { y: 12, opacity: 0, filter: 'blur(3px)' },
        {
          y: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: 0.35,
          ease: 'power2.out',
          clearProps: 'transform,opacity,filter',
        },
      );
    });
    return () => media.revert();
  }, [model]);
  return name;
}
