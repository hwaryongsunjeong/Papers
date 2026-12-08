'use client';

import { useLayoutEffect, useRef, type ReactElement } from 'react';
import { Slot } from 'radix-ui';
import { gsap } from 'gsap';
import { motionOk, springEase } from '@/lib/motion/use-enter';

export type MotionPreset =
  | 'bird'
  | 'comment'
  | 'approved'
  | 'missingFloat'
  | 'missingEnter'
  | 'ring'
  | 'spin'
  | 'stage'
  | 'otpEnter'
  | 'otpBounce'
  | 'otpCircle'
  | 'otpCheck'
  | 'shake';

/** Ref-based motion without a layout wrapper; Slot composes the child's ref. */
export function Motion({
  children,
  preset,
  enabled = true,
}: {
  children: ReactElement;
  preset: MotionPreset;
  enabled?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!enabled || !ref.current) return;
    const element = ref.current;
    const media = gsap.matchMedia();
    media.add(motionOk, () => {
      const loop = { repeat: -1, yoyo: true, ease: 'sine.inOut' };
      switch (preset) {
        case 'bird':
          gsap.to(element, {
            x: 6,
            y: -12,
            rotation: -8,
            duration: 2.5,
            ...loop,
          });
          break;
        case 'comment':
          gsap.to(element, { y: -7, rotation: 2, duration: 3, ...loop });
          break;
        case 'approved':
          gsap.to(element, { y: 7, rotation: 3, duration: 2.5, ...loop });
          break;
        case 'missingFloat':
          gsap.to(element, { y: -9, rotation: 0.7, duration: 2.5, ...loop });
          break;
        case 'missingEnter':
          gsap.from(element, {
            opacity: 0,
            y: 16,
            duration: 0.7,
            ease: springEase,
            clearProps: 'opacity,transform',
          });
          break;
        case 'stage':
          gsap.from(element, {
            opacity: 0,
            y: 8,
            duration: 0.32,
            ease: 'power3.out',
            clearProps: 'opacity,transform',
          });
          break;
        case 'otpEnter':
          gsap.from(element, {
            opacity: 0,
            y: 12,
            duration: 0.36,
            ease: 'power2.out',
            clearProps: 'opacity,transform',
          });
          break;
        case 'spin':
          gsap.to(element, {
            rotation: '+=360',
            duration: 0.8,
            repeat: -1,
            ease: 'none',
          });
          break;
        case 'otpCircle':
        case 'otpCheck':
          gsap.to(element, {
            strokeDashoffset: 0,
            duration: preset === 'otpCircle' ? 0.52 : 0.26,
            delay: preset === 'otpCircle' ? 0.1 : 0.64,
          });
          break;
        case 'otpBounce':
          gsap.to(element, {
            delay: 0.9,
            keyframes: [
              { y: -7, scale: 1.08, duration: 0.189 },
              { y: 2, scale: 0.97, duration: 0.162 },
              { y: -2, scale: 1.02, duration: 0.108 },
              { y: 0, scale: 1, duration: 0.081 },
            ],
            clearProps: 'transform',
          });
          break;
        case 'shake':
          gsap.to(element, {
            keyframes: [-5, 5, -3, 2, 0].map((x) => ({ x, duration: 0.072 })),
            clearProps: 'transform',
          });
          break;
        case 'ring':
          gsap.to(element, {
            repeat: -1,
            keyframes: [
              { rotation: 0, scale: 1, duration: 2.496 },
              ...[-14, 14, -14, 14].map((rotation) => ({
                rotation,
                scale: 1.08,
                duration: 0.128,
              })),
              { rotation: 0, scale: 1, duration: 0.192 },
            ],
          });
          break;
      }
    });
    return () => media.revert();
  }, [preset, enabled]);
  return <Slot.Root ref={ref}>{children}</Slot.Root>;
}
