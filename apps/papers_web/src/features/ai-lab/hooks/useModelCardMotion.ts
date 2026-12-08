'use client';
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { motionOk } from '@/lib/motion/use-enter';
export function useModelCardMotion({
  model,
  index,
  running,
  active,
  score,
}: {
  model: string;
  index: number;
  running: boolean;
  active: boolean;
  score: number | null;
}) {
  const card = useRef<HTMLElement>(null),
    lock = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add(motionOk, () => {
      gsap.fromTo(
        card.current,
        { y: 12, rotateX: -8, scale: 0.975, opacity: 0.45 },
        {
          y: 0,
          rotateX: 0,
          scale: 1,
          opacity: 1,
          duration: 0.5,
          delay: index * 0.04,
          ease: 'back.out(1.15)',
          clearProps: 'transform,opacity',
        },
      );
    });
    return () => media.revert();
  }, [model, index]);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    if (running)
      media.add(motionOk, () => {
        gsap.fromTo(
          lock.current,
          { scale: 1.6, rotation: -20, opacity: 0 },
          {
            scale: 1,
            rotation: 0,
            opacity: 1,
            duration: 0.35,
            ease: 'back.out(2)',
            delay: index * 0.07,
          },
        );
      });
    return () => media.revert();
  }, [running, index]);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    if (active || score !== null)
      media.add(motionOk, () => {
        gsap.fromTo(
          card.current,
          { boxShadow: '0 0 0 0px #7a1f2e00' },
          {
            keyframes: [
              { boxShadow: '0 0 0 4px #7a1f2e0c', duration: 0.3 },
              { boxShadow: '0 0 0 0px #7a1f2e00', duration: 0.5 },
            ],
            clearProps: 'boxShadow',
          },
        );
      });
    return () => media.revert();
  }, [active, score]);
  return { card, lock };
}
