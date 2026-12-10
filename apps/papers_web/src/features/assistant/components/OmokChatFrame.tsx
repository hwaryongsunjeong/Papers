'use client';
import { useCallback, useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { Dialog, DialogContent } from '@/components/ui';
import { assistantClassNames } from './assistantStyles';

/** Keep Radix mounted during the exit so focus returns only after the scale/fade. */
export function OmokChatFrame({
  open,
  onClose,
  profile,
  closeProfile,
  children,
}: {
  open: boolean;
  onClose: () => void;
  profile: boolean;
  closeProfile: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const tween = useRef<gsap.core.Tween | null>(null);
  const setPanel = useCallback((element: HTMLDivElement | null) => {
    panel.current = element;
    if (element) {
      // Keep the panel anchored while it scales in; focus must not scroll the page.
      element.style.willChange = 'transform, opacity';
      element.style.transformOrigin = 'bottom right';
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        gsap.set(element, {
          scale: 0.96,
          opacity: 0,
          force3D: true,
        });
    }
    if (!element) {
      tween.current?.kill();
      closing.current = false;
    }
  }, []);
  const close = () => {
    if (closing.current) return;
    const element = panel.current;
    if (
      !element ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      onClose();
      return;
    }
    closing.current = true;
    tween.current?.kill();
    tween.current = gsap.to(element, {
      scale: 0.96,
      opacity: 0,
      force3D: true,
      duration: 0.16,
      ease: 'power2.in',
      onComplete: () => {
        closing.current = false;
        onClose();
      },
    });
  };
  return (
    <Dialog
      modal={false}
      open={open}
      onOpenChange={(value) => {
        if (!value) close();
      }}
    >
      <DialogContent
        ref={setPanel}
        className={assistantClassNames('floatingOmokChat')}
        showOverlay={false}
        showCloseButton={false}
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (profile) {
            event.preventDefault();
            closeProfile();
          }
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          closing.current = false;
          const element = panel.current;
          if (!element) return;
          tween.current?.kill();
          tween.current = gsap.fromTo(
            element,
            {
              scale: Number(gsap.getProperty(element, 'scaleX')),
              opacity: Number(gsap.getProperty(element, 'opacity')),
            },
            {
              scale: 1,
              opacity: 1,
              duration: window.matchMedia('(prefers-reduced-motion: reduce)')
                .matches
                ? 0
                : 0.2,
              ease: 'power3.out',
              force3D: true,
              onComplete: () => {
                element.style.willChange = '';
                element.focus({ preventScroll: true });
              },
            },
          );
        }}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}
