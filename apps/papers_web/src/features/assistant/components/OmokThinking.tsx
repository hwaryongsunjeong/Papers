'use client';
import { assistantClassNames } from '@/features/assistant/components/assistantStyles';

import { homeClassNames } from '@/features/home/components/homeStyles';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

export function OmokThinking({ message }: { message: string }) {
  const root = useRef<HTMLDivElement>(null);
  const avatar = useRef<HTMLSpanElement>(null);
  const dots = useRef<(HTMLElement | null)[]>([]);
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
        gsap.to(dots.current.filter(Boolean), {
          y: -4,
          opacity: 1,
          duration: 0.42,
          stagger: 0.13,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
        gsap.to(avatar.current, {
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
    <div
      ref={root}
      className={assistantClassNames('floatingOmokThinking')}
      role="status"
    >
      <span
        ref={avatar}
        className={assistantClassNames(homeClassNames('omokAvatar'))}
        aria-hidden
      />
      <div className={assistantClassNames('omokThinkingBubble')}>
        <span ref={copy} className={assistantClassNames('omokThinkingCopy')}>
          {message}
        </span>
        <span className={assistantClassNames('omokThinkingDots')} aria-hidden>
          <i
            ref={(node) => {
              dots.current[0] = node;
            }}
            className={assistantClassNames('omokThinkingDot')}
          />
          <i
            ref={(node) => {
              dots.current[1] = node;
            }}
            className={assistantClassNames('omokThinkingDot')}
          />
          <i
            ref={(node) => {
              dots.current[2] = node;
            }}
            className={assistantClassNames('omokThinkingDot')}
          />
        </span>
      </div>
    </div>
  );
}
