'use client';

import { useLayoutEffect, useRef } from 'react';
import { Star } from 'lucide-react';
import { gsap } from 'gsap';
import { motionOk } from '@/lib/motion/use-enter';

/** Shared favorite feedback for gallery cards and their preview toolbar. */
export function FavoriteStar({
  active,
  size = 16,
  burst = false,
}: {
  active: boolean;
  size?: number;
  burst?: boolean;
}) {
  const icon = useRef<SVGSVGElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!active || !icon.current) return;
    const media = gsap.matchMedia();
    media.add(motionOk, () => {
      gsap.fromTo(
        icon.current,
        { scale: 0.6, rotation: -20 },
        {
          keyframes: [
            { scale: 1.35, rotation: 12, duration: 0.228 },
            { scale: 1, rotation: 0, duration: 0.152 },
          ],
          clearProps: 'transform',
        },
      );
      if (ring.current)
        gsap.fromTo(
          ring.current,
          { scale: 0.5, opacity: 1 },
          { scale: 1.7, opacity: 0, duration: 0.45, ease: 'power1.out' },
        );
    });
    return () => media.revert();
  }, [active]);
  return (
    <>
      <Star
        ref={icon}
        size={size}
        style={{ color: active ? '#f5b301' : undefined }}
        fill={active ? '#f5b301' : 'none'}
      />
      {burst && (
        <span
          ref={ring}
          aria-hidden
          className="pointer-events-none absolute inset-[3px] rounded-full border-2 border-dotted border-[#f5b301] opacity-0 motion-reduce:hidden"
        />
      )}
    </>
  );
}
