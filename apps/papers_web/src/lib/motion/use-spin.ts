'use client';
import { useLayoutEffect, type RefObject } from 'react';
import { gsap } from 'gsap';
import { motionOk } from './use-enter';
export function useSpin(ref: RefObject<HTMLElement | null>, duration = 0.8) {
  useLayoutEffect(() => {
    if (!ref.current) return;
    const media = gsap.matchMedia();
    media.add(motionOk, () => {
      gsap.to(ref.current, {
        rotation: 360,
        repeat: -1,
        ease: 'none',
        duration,
      });
    });
    return () => media.revert();
  }, [ref, duration]);
}
