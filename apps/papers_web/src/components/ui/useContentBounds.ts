'use client';
import { useLayoutEffect, useState, type CSSProperties } from 'react';

/** Match the visible content pane, including a resized/collapsed navigation rail. */
export function useContentBounds(enabled: boolean) {
  const [bounds, setBounds] = useState<CSSProperties>();
  useLayoutEffect(() => {
    if (!enabled) return;
    const main = document.querySelector('[data-app-main]');
    if (!main) return;
    const update = () => {
      const r = main.getBoundingClientRect();
      const inset = window.innerWidth < 682 ? 8 : 16;
      const top = Math.max(inset, r.top + inset);
      setBounds({
        left: Math.max(inset, r.left + inset),
        top,
        width: Math.min(r.width, window.innerWidth - r.left) - inset * 2,
        height: Math.max(
          240,
          Math.min(r.bottom, window.innerHeight) - top - inset,
        ),
        maxWidth: 'none',
        maxHeight: 'none',
        translate: 'none',
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(main);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [enabled]);
  return enabled ? bounds : undefined;
}
