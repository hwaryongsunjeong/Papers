'use client';
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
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
  const paper = useRef<HTMLDivElement>(null);
  const scan = useRef<HTMLDivElement>(null);
  const seal = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const number = useRef<SVGTextElement>(null);
  const previous = useRef(model);
  useLayoutEffect(() => {
    const changed = previous.current !== model;
    previous.current = model;
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline();
      tl.fromTo(
        paper.current,
        {
          y: changed ? 26 : 18,
          rotate: changed ? -4 : -1,
          opacity: 0,
          scale: 0.97,
        },
        {
          y: 0,
          rotate: 0,
          opacity: 1,
          scale: 1,
          duration: 0.55,
          delay: changed ? 0 : index * 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        },
      );
      const lines = paper.current?.querySelectorAll('[data-paper-line]');
      if (lines?.length)
        tl.fromTo(
          lines,
          { scaleX: 0.1, opacity: 0 },
          {
            scaleX: 1,
            opacity: 1,
            transformOrigin: 'left',
            stagger: 0.05,
            duration: 0.28,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
          },
          0.18,
        );
    });
    return () => media.revert();
  }, [model, index]);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      if (active && score === null)
        gsap.fromTo(
          scan.current,
          { y: 0, opacity: 0 },
          {
            y: 132,
            opacity: 0.8,
            duration: 1.35,
            repeat: -1,
            ease: 'power1.inOut',
          },
        );
      if (running && seal.current)
        gsap.fromTo(
          seal.current,
          { scale: 1.5, rotate: -18, opacity: 0 },
          {
            scale: 1,
            rotate: -10,
            opacity: 1,
            duration: 0.35,
            delay: index * 0.08,
            ease: 'back.out(1.8)',
          },
        );
    });
    return () => media.revert();
  }, [active, running, score, index]);
  useLayoutEffect(() => {
    if (score === null || !ring.current || !number.current) return;
    const value = { score: 0 };
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tl = gsap.timeline();
    tl.fromTo(
      paper.current,
      { y: 8 },
      { y: 0, duration: reduce ? 0 : 0.4, ease: 'power2.out' },
    ).to(
      value,
      {
        score,
        duration: reduce ? 0 : 1.15,
        ease: 'power3.out',
        onUpdate: () => {
          ring.current!.style.strokeDashoffset = String(
            351.86 * (1 - value.score / 100),
          );
          ring.current!.style.stroke = `hsl(${value.score * 1.25} 42% 42%)`;
          number.current!.textContent = String(Math.round(value.score));
        },
      },
      0,
    );
    return () => {
      tl.kill();
    };
  }, [score]);
  return { paper, scan, seal, ring, number };
}
