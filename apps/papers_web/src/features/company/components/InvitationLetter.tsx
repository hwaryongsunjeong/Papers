'use client';
import { companyClassNames } from '@/features/company/components/companyStyles';

import Image from 'next/image';
import { logoMark } from '@/components/common/papersLogo';
import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui';

const reduced = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const pieces = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Radially throws the paper pieces from the middle of the stage. */
function burst(root: HTMLElement, distance: number) {
  return gsap.fromTo(
    root.querySelectorAll('.inviteSpark'),
    { x: 0, y: 0, scale: 0, rotation: 0, opacity: 1 },
    {
      x: (i, _, all) =>
        Math.cos((i / all.length) * Math.PI * 2) * distance * (1 + (i % 3) / 4),
      y: (i, _, all) =>
        Math.sin((i / all.length) * Math.PI * 2) * distance * (1 + (i % 4) / 5),
      scale: (i) => 0.7 + (i % 3) * 0.35,
      rotation: (i) => (i % 2 ? 260 : -220),
      opacity: 0,
      duration: 1,
      ease: 'power3.out',
    },
  );
}

// The stylesheet describes the finished, opened letter. GSAP only animates
// towards it, so reduced motion and a skipped intro show the same screen.
export function InvitationLetter({
  company,
  busy,
  error,
  accepted,
  onAccept,
  onLater,
  onVisit,
}: {
  company: string;
  busy: boolean;
  error: string;
  accepted: boolean;
  onAccept: () => void;
  onLater: () => void;
  onVisit: () => void;
}) {
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const intro = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    if (!stage || reduced()) return;
    const context = gsap.context(() => {
      const timeline = gsap.timeline({
        onStart: () => setPlaying(true),
        onComplete: () => setPlaying(false),
      });
      intro.current = timeline;
      gsap.set('.inviteEnvelope', { y: -90 });
      gsap.set('.inviteFlap', { rotationX: 0, zIndex: 4 });
      gsap.set('.invitePaper', { y: 150, scale: 0.84, opacity: 0 });
      gsap.set('.inviteSeal', { opacity: 1, scale: 1 });
      gsap.set('.inviteLine', { y: 14, opacity: 0 });
      timeline
        // 1. The letter swoops in from the upper left, trailing paper.
        .fromTo(
          '.inviteFlight',
          { x: () => -window.innerWidth * 0.75, rotation: -300, scale: 0.2 },
          {
            x: 0,
            rotation: 0,
            scale: 1,
            duration: 1.25,
            ease: 'power2.out',
          },
          0,
        )
        .fromTo(
          '.inviteFlight',
          { y: -140 },
          {
            keyframes: { y: [-140, -260, -60, 46, 0] },
            duration: 1.25,
            ease: 'none',
          },
          0,
        )
        .fromTo(
          '.inviteTrail',
          { x: () => -window.innerWidth * 0.6, y: -200, opacity: 0.9 },
          {
            x: (i) => -30 - i * 22,
            y: (i) => 30 + (i % 3) * 18,
            rotation: (i) => 180 + i * 40,
            opacity: 0,
            duration: 1.1,
            stagger: 0.06,
            ease: 'power2.out',
          },
          0.08,
        )
        // 2. Landing: squash, shake and an impatient wiggle.
        .to('.inviteFlight', { scaleX: 1.16, scaleY: 0.82, duration: 0.09 })
        .to('.inviteFlight', {
          scaleX: 1,
          scaleY: 1,
          duration: 0.55,
          ease: 'elastic.out(1, 0.38)',
        })
        .to('.inviteShake', { keyframes: { x: [-8, 7, -4, 3, 0] } }, '<')
        .to('.inviteFlight', {
          keyframes: { rotation: [-7, 6, -4, 3, 0] },
          duration: 0.45,
        })
        // 3. The seal breaks, the flap opens and the paper rises.
        .to('.inviteSeal', { scale: 2.2, opacity: 0, duration: 0.28 })
        .add(burst(stage, 130), '<')
        .to('.inviteFlap', {
          rotationX: 180,
          duration: 0.42,
          ease: 'power2.inOut',
        })
        .set('.inviteFlap', { zIndex: 0 })
        .to('.inviteEnvelope', { y: 0, duration: 0.55, ease: 'power3.inOut' })
        .to(
          '.invitePaper',
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.7,
            ease: 'back.out(1.5)',
          },
          '<0.08',
        )
        .to(
          '.inviteLine',
          { y: 0, opacity: 1, duration: 0.35, stagger: 0.09 },
          '-=0.35',
        )
        .fromTo(
          '.inviteAccept',
          { scale: 0.5 },
          { scale: 1, duration: 0.5, ease: 'back.out(3)' },
          '-=0.2',
        );
    }, stage);
    return () => {
      intro.current = null;
      context.revert();
    };
  }, [stage]);

  useEffect(() => {
    if (!stage || !accepted || reduced()) return;
    intro.current?.progress(1);
    const context = gsap.context(() => {
      gsap
        .timeline()
        .fromTo(
          '.inviteStamp',
          { scale: 3.4, rotation: -45, opacity: 0 },
          {
            scale: 1,
            rotation: -12,
            opacity: 1,
            duration: 0.34,
            ease: 'power4.in',
          },
        )
        .to('.inviteShake', {
          keyframes: { y: [10, -7, 4, 0], x: [-5, 4, -2, 0] },
          duration: 0.35,
        })
        .add(burst(stage, 190), '<');
    }, stage);
    return () => context.revert();
  }, [stage, accepted]);

  return (
    <div className={companyClassNames('inviteStage')} ref={setStage}>
      <div className={companyClassNames('inviteShake')}>
        <div className={companyClassNames('inviteFlight')}>
          <div className={companyClassNames('inviteEnvelope')}>
            <span className={companyClassNames('inviteBack')} aria-hidden />
            <span className={companyClassNames('inviteFlap')} aria-hidden />
            <div className={companyClassNames('invitePaper')}>
              <span className={companyClassNames('inviteLine inviteBadge')}>
                <ShieldCheck size={14} aria-hidden /> 관리자 초대장
              </span>
              <h2 className={'inviteLine'}>{company}</h2>
              <p className={'inviteLine'} role="status">
                {accepted
                  ? '이제 함께예요! 팀을 만나러 가볼까요?'
                  : '회사를 함께 운영할 당신을 기다리고 있어요.'}
              </p>
              {error && (
                <p className={companyClassNames('inviteError')} role="alert">
                  {error}
                </p>
              )}
              {accepted ? (
                <>
                  <strong className={companyClassNames('inviteStamp')}>
                    합류 완료
                  </strong>
                  <Button
                    className={companyClassNames('inviteAccept')}
                    onClick={onVisit}
                  >
                    회사 둘러보기
                  </Button>
                </>
              ) : (
                <Button
                  className={companyClassNames('inviteAccept')}
                  disabled={busy}
                  onClick={onAccept}
                >
                  {busy ? '수락하는 중…' : '초대 수락'}
                </Button>
              )}
              <button
                type="button"
                className={companyClassNames('inviteLater')}
                onClick={onLater}
              >
                {accepted ? '닫기' : '나중에 볼게요'}
              </button>
            </div>
            <span className={companyClassNames('inviteFront')} aria-hidden />
            <span className={companyClassNames('inviteSeal')} aria-hidden>
              <Image
                {...logoMark}
                alt=""
                style={{ height: 26, width: 'auto' }}
              />
            </span>
          </div>
        </div>
      </div>
      {pieces(7).map((i) => (
        <span
          className={companyClassNames('inviteTrail')}
          key={i}
          aria-hidden
        />
      ))}
      {pieces(18).map((i) => (
        <span
          className={companyClassNames('inviteSpark')}
          key={i}
          aria-hidden
        />
      ))}
      {playing && (
        <button
          type="button"
          className={companyClassNames('inviteSkip')}
          onClick={() => intro.current?.progress(1)}
        >
          연출 건너뛰기
        </button>
      )}
    </div>
  );
}
