'use client';
import { useCallback, useEffect, useState } from 'react';

/** 요소의 실제 픽셀 크기. 차트를 화면 폭에 맞춰 다시 그릴 때 쓴다. ref는 콜백 ref라 늦게 붙어도 된다. */
export function useElementSize<T extends HTMLElement>() {
  const [element, setElement] = useState<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((s) =>
        s.width === width && s.height === height ? s : { width, height },
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  const ref = useCallback((node: T | null) => setElement(node), []);
  return [ref, size] as const;
}
