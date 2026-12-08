'use client';
import { useLayoutEffect, type RefObject } from 'react';
import { gsap } from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { motionOk } from './use-enter';

gsap.registerPlugin(CustomEase);
const cardEase = CustomEase.create('boardCard', 'M0,0 C0.22,1.45 0.36,1 1,1');

/** Card hover and drag transforms share one GSAP lifecycle, including reduced motion. */
export function useCardMotion(
  ref: RefObject<HTMLElement | null>,
  dragging: boolean,
) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const media = gsap.matchMedia();
    media.add(motionOk, (context) => {
      // Event-created tweens must belong to the context too, so preference
      // changes and unmount revert transforms and cancel pending animations.
      const move = context.add('move', (hover: boolean) =>
        gsap.to(element, {
          y: !dragging && hover ? -3 : 0,
          rotation: dragging ? 1.5 : 0,
          scale: dragging ? 0.98 : 1,
          duration: 0.28,
          ease: cardEase,
          overwrite: true,
        }),
      );
      const enter = () => {
        move(true);
      };
      const leave = () => {
        move(false);
      };
      if (dragging || element.matches(':hover'))
        move(element.matches(':hover'));
      element.addEventListener('pointerenter', enter);
      element.addEventListener('pointerleave', leave);
      return () => {
        element.removeEventListener('pointerenter', enter);
        element.removeEventListener('pointerleave', leave);
      };
    });
    return () => media.revert();
  }, [ref, dragging]);
}
