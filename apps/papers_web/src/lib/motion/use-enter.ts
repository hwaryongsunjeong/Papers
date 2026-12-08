'use client';
import { useLayoutEffect, type RefObject } from 'react';
import { gsap } from 'gsap';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(CustomEase);

/** 움직임을 줄이도록 설정한 사용자에게는 애니메이션을 하지 않는다. */
export const motionOk = '(prefers-reduced-motion: no-preference)';

/** tokens.css의 --pb-spring(cubic-bezier(0.22, 1.35, 0.36, 1))과 같은 곡선. 살짝 튕긴다. */
export const springEase = CustomEase.create(
  'pbSpring',
  'M0,0 C0.22,1.35 0.36,1 1,1',
);

export type EnterOptions = {
  /** 시작 전 대기(초) */
  delay?: number;
  /** 아래에서 올라오는 거리(px) */
  y?: number;
  /** 시작 배율(1이면 크기 변화 없음) */
  scale?: number;
  duration?: number;
  ease?: gsap.EaseString | gsap.EaseFunction;
};

/**
 * 요소가 화면에 붙을 때 아래에서 살짝 올라오며 나타난다(ADR-103: GSAP UI 모션).
 * - 첫 그림 전에 시작하도록 useLayoutEffect를 쓴다. 클라이언트에서 마운트되는 요소에 쓴다.
 *   서버가 그린 첫 화면에 쓰면 보였다가 다시 나타나는 깜빡임이 생긴다.
 * - 끝나면 인라인 스타일을 지워 다른 스타일과 겹치지 않게 한다.
 */
export function useEnter(
  ref: RefObject<HTMLElement | null>,
  {
    delay = 0,
    y = 5,
    scale = 1,
    duration = 0.28,
    ease = 'power1.out',
  }: EnterOptions = {},
) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const media = gsap.matchMedia();
    media.add(motionOk, () => {
      gsap.from(element, {
        opacity: 0,
        y,
        scale,
        duration,
        delay,
        ease,
        clearProps: 'opacity,transform',
      });
    });
    return () => media.revert();
  }, [ref, delay, y, scale, duration, ease]);
}
