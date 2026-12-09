'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useEnter } from '@/lib/motion/use-enter';
import { gsap } from 'gsap';
import { createPortal } from 'react-dom';
import { PageSkeleton } from './PageSkeleton';
import { useSpin } from '@/lib/motion/use-spin';
const messages = [
  '오목이가 화면을 그리는 중...',
  '바둑이가 화면을 배달하는 중...',
  '종이 친구들이 마지막으로 확인하는 중...',
];
function LoadingMessage({ message }: { message: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEnter(ref, { y: 5, duration: 0.2 });
  return (
    <span ref={ref} className="whitespace-nowrap text-sm text-muted-foreground">
      {message}
    </span>
  );
}
export function LoadingIndicator() {
  const overlay = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = overlay.current;
    if (!element) return;
    document
      .querySelectorAll('[data-loading-exit]')
      .forEach((node) => node.remove());
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const tween = gsap.fromTo(
      element,
      { opacity: 0 },
      { opacity: 1, duration: reduce ? 0 : 0.2, ease: 'power1.out' },
    );
    return () => {
      tween.kill();
      if (reduce) return;
      // Keep a non-interactive visual copy for the exit after the route unmounts.
      const copy = element.cloneNode(true) as HTMLElement;
      copy.removeAttribute('role');
      copy.setAttribute('aria-hidden', 'true');
      copy.dataset.loadingExit = '';
      copy.style.pointerEvents = 'none';
      document.body.append(copy);
      gsap.to(copy, {
        opacity: 0,
        duration: 0.18,
        ease: 'power1.in',
        onComplete: () => copy.remove(),
      });
    };
  }, []);
  const spinner = useRef<HTMLSpanElement>(null);
  const [index, setIndex] = useState(0);
  useSpin(spinner);
  useEffect(() => {
    const timer = setInterval(
      () => setIndex((i) => (i + 1) % messages.length),
      2400,
    );
    return () => clearInterval(timer);
  }, []);
  return createPortal(
    <div
      ref={overlay}
      role="status"
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4 bg-black/10 backdrop-blur-[1px]"
    >
      <div className="flex flex-col items-center gap-4 rounded-2xl bg-background/95 px-8 py-7 shadow-sm">
        <span
          ref={spinner}
          aria-hidden
          className="size-7 rounded-full border-[3px] border-muted border-t-primary"
        />
        <LoadingMessage key={index} message={messages[index]} />
      </div>
    </div>,
    document.body,
  );
}
export function SkeletonState({ compact = false }: { compact?: boolean }) {
  if (!compact) return <PageSkeleton />;
  return (
    <div
      role="status"
      aria-label="콘텐츠 로딩"
      aria-busy="true"
      className={compact ? 'w-full space-y-3 py-4' : 'w-full space-y-6 p-6'}
    >
      <div aria-hidden className="space-y-4 motion-safe:animate-pulse">
        <div className="h-7 w-2/5 rounded-lg bg-muted" />
        <div className="h-4 w-3/5 rounded-md bg-muted" />
        <div className="h-4 w-full rounded-md bg-muted" />
        <div className="h-4 w-4/5 rounded-md bg-muted" />
        {!compact && (
          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="h-36 rounded-xl bg-muted" />
            <div className="h-36 rounded-xl bg-muted" />
          </div>
        )}
      </div>
    </div>
  );
}
export function LoadingState() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 900);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <SkeletonState />
      {slow && <LoadingIndicator />}
    </>
  );
}
