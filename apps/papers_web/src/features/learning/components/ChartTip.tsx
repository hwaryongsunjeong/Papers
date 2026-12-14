'use client';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

type Tip = { text: string; x: number; y: number; below?: number };

/**
 * 차트 칸·점·막대가 많아(수백 개) 요소마다 툴팁 컴포넌트를 달지 않고,
 * `data-tip` 속성을 가진 요소에 마우스를 올리거나 포커스하면 하나의 툴팁을 보여 준다.
 * 본문(main)이 CSS 컨테이너라 그 안의 fixed는 화면 기준이 아니므로 body에 그린다.
 */
export function ChartTipLayer({ children }: { children: ReactNode }) {
  const [tip, setTip] = useState<Tip | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  useLayoutEffect(() => {
    if (!tip || !box.current) return;
    const { offsetWidth: w, offsetHeight: h } = box.current;
    const left = Math.max(8, Math.min(tip.x + 14, innerWidth - w - 8));
    const top =
      tip.below != null
        ? tip.below + 8
        : tip.y + 18 + h > innerHeight
          ? tip.y - h - 12
          : tip.y + 18;
    setPos((p) => (p.left === left && p.top === top ? p : { left, top }));
  }, [tip]);
  const find = (target: EventTarget | null) =>
    target instanceof Element
      ? target.closest<HTMLElement | SVGElement>('[data-tip]')
      : null;
  return (
    <div
      className="contents"
      onPointerOver={(e) => {
        const el = find(e.target);
        setTip(
          el
            ? { text: el.dataset.tip ?? '', x: e.clientX, y: e.clientY }
            : null,
        );
      }}
      onPointerMove={(e) =>
        setTip((t) => (t ? { ...t, x: e.clientX, y: e.clientY } : t))
      }
      onPointerLeave={() => setTip(null)}
      onFocus={(e) => {
        const el = find(e.target);
        if (!el) return;
        const r = el.getBoundingClientRect();
        setTip({
          text: el.dataset.tip ?? '',
          x: r.left - 14,
          y: r.top,
          below: r.bottom,
        });
      }}
      onBlur={() => setTip(null)}
    >
      {children}
      {tip?.text &&
        createPortal(
          <div
            ref={box}
            role="tooltip"
            className="pointer-events-none fixed z-60 max-w-[300px] rounded-md bg-foreground px-2.5 break-keep py-[7px] text-xs leading-[1.45] text-background shadow-[0_12px_32px_rgb(0_0_0/.14)]"
            style={pos}
          >
            {tip.text}
          </div>,
          document.body,
        )}
    </div>
  );
}
