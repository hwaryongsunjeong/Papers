'use client';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { X } from 'lucide-react';
import { Button } from '@/components/ui';
import { toolLabels, type ToolId } from '../utils/toolPanel';

export const toolPanelId = 'shell-tool-panel';

const reduced = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * 우측 도구 패널 틀. 레일 바로 왼쪽 가장자리에서 미끄러져 나와 콘텐츠 위에 겹친다.
 * 바깥 상자가 레일 경계에서 잘라 주므로 레일 위로는 지나가지 않고, 콘텐츠를 어둡게 하지 않는다.
 * 바깥 상자 왼쪽 여백(pl-16)은 그림자가 잘리지 않고 끝까지 흐려지게 하는 자리다.
 * 모달이 아니라서 패널을 연 채 콘텐츠를 계속 쓸 수 있다.
 */
export function ToolPanel({
  tool,
  open,
  onClose,
  onExited,
  children,
}: {
  tool: ToolId | null;
  open: boolean;
  onClose: () => void;
  onExited: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const mounted = tool !== null;

  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    const fresh = element.dataset.entered !== 'true';
    element.dataset.entered = 'true';
    if (open) {
      const tween = gsap.fromTo(
        element,
        {
          xPercent: fresh ? 100 : Number(gsap.getProperty(element, 'xPercent')),
        },
        {
          xPercent: 0,
          duration: reduced() ? 0 : 0.36,
          ease: 'power3.out',
        },
      );
      if (fresh) element.focus({ preventScroll: true });
      return () => {
        tween.kill();
      };
    }
    const hadFocus = element.contains(document.activeElement);
    const tween = gsap.to(element, {
      xPercent: 100,
      duration: reduced() ? 0 : 0.24,
      ease: 'power2.in',
      onComplete: onExited,
    });
    if (hadFocus && tool)
      document
        .querySelector<HTMLElement>(
          `[data-app-rail] [aria-controls="${toolPanelId}"][data-tool="${tool}"]`,
        )
        ?.focus({ preventScroll: true });
    return () => {
      tween.kill();
    };
    // 열림·닫힘이 바뀔 때만 움직인다. 도구 전환은 아래 효과가 맡는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mounted]);

  useLayoutEffect(() => {
    const element = body.current;
    if (!element || !open || reduced()) return;
    const tween = gsap.fromTo(
      element,
      { opacity: 0, x: 8 },
      {
        opacity: 1,
        x: 0,
        duration: 0.2,
        ease: 'power2.out',
        clearProps: 'all',
      },
    );
    return () => {
      tween.kill();
    };
    // 열린 채 다른 도구로 바꿀 때만 내용이 살짝 바뀌어 들어온다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool]);

  if (!tool) return null;
  return (
    <div className="pointer-events-none fixed inset-y-0 right-[52px] z-40 w-[424px] max-w-[calc(100vw-52px)] overflow-hidden py-[var(--pb-shell-inset)] pl-16 max-[681px]:right-0 max-[681px]:w-full max-[681px]:max-w-none max-[681px]:p-2">
      <section
        ref={panel}
        id={toolPanelId}
        role="region"
        aria-label={toolLabels[tool]}
        tabIndex={-1}
        data-tool-panel={tool}
        inert={!open}
        onKeyDown={(event) => {
          // 패널 안에서 연 대화상자(포털)의 Escape는 그 대화상자만 닫는다.
          if (
            event.key === 'Escape' &&
            !event.defaultPrevented &&
            event.currentTarget.contains(event.target as Node)
          ) {
            event.preventDefault();
            onClose();
          }
        }}
        className="pointer-events-auto relative flex h-full flex-col overflow-hidden rounded-[12px] border border-black/5 bg-muted shadow-[-1px_0_0_#18181b0a,-16px_0_40px_-12px_#18181b2e] outline-none"
      >
        <div ref={body} className="flex min-h-0 flex-1 flex-col">
          {children}
        </div>
      </section>
    </div>
  );
}

/** 알림·캘린더 패널 머리. 오목이는 프로필 버튼이 있는 자기 머리를 쓴다. */
export function ToolPanelHeader({
  icon,
  title,
  aside,
  onClose,
}: {
  icon: ReactNode;
  title: string;
  aside?: ReactNode;
  onClose: () => void;
}) {
  return (
    <header className="flex shrink-0 items-center gap-2 px-5 pt-5 pb-4">
      <h2 className="m-0 flex items-center gap-2 text-base font-semibold">
        {icon}
        {title}
      </h2>
      {aside}
      <Button
        variant="ghost"
        size="icon"
        className="ml-auto size-8 hover:bg-black/5"
        aria-label={`${title} 패널 닫기`}
        onClick={onClose}
      >
        <X size={17} />
      </Button>
    </header>
  );
}
