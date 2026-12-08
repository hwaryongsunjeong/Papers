'use client';
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { motionOk } from '@/lib/motion/use-enter';
export function PulsePlaceholder() {
  const element = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add(motionOk, () => {
      if (element.current)
        gsap.to(element.current, {
          opacity: 0.45,
          duration: 0.75,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
    });
    return () => media.revert();
  }, []);
  return <i ref={element} />;
}
