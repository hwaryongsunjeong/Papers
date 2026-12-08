'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { LoadingIndicator } from './LoadingState';
export function NavigationFeedback() {
  const path = usePathname();
  const query = useSearchParams().toString();
  const [slow, setSlow] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const reset = () => {
      if (timer.current) clearTimeout(timer.current);
      setSlow(false);
    };
    reset();
    const click = (event: MouseEvent) => {
      const anchor =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>('a[href]')
          : null;
      if (
        !anchor ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        anchor.target === '_blank' ||
        anchor.hasAttribute('download') ||
        anchor.origin !== location.origin ||
        anchor.pathname + anchor.search === location.pathname + location.search
      )
        return;
      reset();
      timer.current = setTimeout(() => {
        if (!document.querySelector('[role="dialog"][data-state="open"]'))
          setSlow(true);
      }, 900);
    };
    document.addEventListener('click', click, true);
    window.addEventListener('papers:navigation-blocked', reset);
    window.addEventListener('pageshow', reset);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener('click', click, true);
      window.removeEventListener('papers:navigation-blocked', reset);
      window.removeEventListener('pageshow', reset);
    };
  }, [path, query]);
  return slow ? <LoadingIndicator /> : null;
}
