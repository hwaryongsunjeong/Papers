'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

export function OmokThinking({ message }: { message: string }) {
  const root = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const context = gsap.context(() => {
        gsap.from(root.current, {
          opacity: 0,
          y: 8,
          duration: 0.28,
          ease: 'power2.out',
        });
        gsap.to('.omokThinkingDot', {
          y: -4,
          opacity: 1,
          duration: 0.42,
          stagger: 0.13,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
        gsap.to('.omokAvatar', {
          y: -2,
          rotation: 3,
          duration: 1.2,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      }, root);
      return () => context.revert();
    });
    return () => media.revert();
  }, []);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        copy.current,
        { opacity: 0, y: 5 },
        { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out' },
      );
    });
    return () => context.revert();
  }, [message]);
  return (
    <div ref={root} className="floatingOmokThinking" role="status">
      <span className="omokAvatar" aria-hidden />
      <div className="omokThinkingBubble">
        <span ref={copy} className="omokThinkingCopy">
          {message}
        </span>
        <span className="omokThinkingDots" aria-hidden>
          <i className="omokThinkingDot" />
          <i className="omokThinkingDot" />
          <i className="omokThinkingDot" />
        </span>
      </div>
    </div>
  );
}
