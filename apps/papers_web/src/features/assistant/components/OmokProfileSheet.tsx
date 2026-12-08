'use client';
import { assistantClassNames } from '@/features/assistant/components/assistantStyles';

import { homeClassNames } from '@/features/home/components/homeStyles';

import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { BookOpen, Heart, MessageCircle, Sparkles, X } from 'lucide-react';

export function OmokProfileSheet({ onClose }: { onClose: () => void }) {
  const sheet = useRef<HTMLElement>(null);
  const shade = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  useLayoutEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const context = gsap.context(() => {
      if (!reduced) {
        gsap.fromTo(
          sheet.current,
          { yPercent: 100 },
          { yPercent: 0, duration: 0.4, ease: 'power3.out' },
        );
        gsap.fromTo(
          shade.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.25 },
        );
      }
    });
    return () => {
      context.revert();
      requestAnimationFrame(() => previous?.focus());
    };
  }, []);
  function close() {
    if (closing.current) return;
    closing.current = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose();
      return;
    }
    gsap.to(shade.current, { opacity: 0, duration: 0.2 });
    gsap.to(sheet.current, {
      yPercent: 100,
      duration: 0.25,
      ease: 'power2.in',
      onComplete: onClose,
    });
  }
  return (
    <div
      className={assistantClassNames('omokProfileOverlay')}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
        if (event.key === 'Tab') {
          const items = sheet.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled), a[href]',
          );
          if (!items?.length) return;
          const first = items[0],
            last = items[items.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }}
    >
      <button
        ref={shade}
        className={assistantClassNames('omokProfileDim')}
        onClick={close}
        tabIndex={-1}
        aria-label="프로필 닫기"
      />
      <section
        ref={sheet}
        className={assistantClassNames('omokProfileSheet')}
        role="dialog"
        aria-modal="true"
        aria-labelledby="omok-profile-name"
      >
        <div className={assistantClassNames('omokProfileCover')}>
          <span className={assistantClassNames('omokProfileHandle')} />
          <button
            ref={closeButton}
            onClick={close}
            aria-label="오목이 프로필 닫기"
          >
            <X size={18} />
          </button>
          <span className={assistantClassNames('omokProfileTag')}>
            <Sparkles size={12} /> YOUR PAPERS
          </span>
        </div>
        <div className={assistantClassNames('omokProfileBody')}>
          <span
            className={assistantClassNames(
              homeClassNames('omokAvatar omokProfilePortrait'),
            )}
            aria-hidden
          />
          <span className={assistantClassNames('omokProfileOnline')}>
            <i /> 함께 일하는 중
          </span>
          <h2 id="omok-profile-name">
            오목이 <Sparkles size={16} />
          </h2>
          <small className={assistantClassNames('omokProfileUsername')}>
            @omok · Papers
          </small>
          <p>
            흩어진 문서를 모으고, 복잡한 이야기를 정리해요.
            <br />
            오늘도 당신의 보고서 옆에 있을게요.
          </p>
          <div className={assistantClassNames('omokProfileInterests')}>
            <span>
              <BookOpen size={13} /> 문서 탐험가
            </span>
            <span>
              <Heart size={13} /> 따뜻한 햇살
            </span>
          </div>
          <div className={assistantClassNames('omokProfileAbout')}>
            <strong>우리, 이런 일을 같이 해요</strong>
            <p>
              필요한 문서 찾기 · 긴 내용 요약하기
              <br />
              보고서 초안 함께 다듬기
            </p>
          </div>
          <button
            className={assistantClassNames('omokProfileChatButton')}
            onClick={close}
          >
            <MessageCircle size={16} /> 오목이와 대화하기
          </button>
        </div>
      </section>
    </div>
  );
}
