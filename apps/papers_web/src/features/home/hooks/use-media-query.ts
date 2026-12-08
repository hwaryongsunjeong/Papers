'use client';
import { useSyncExternalStore } from 'react';

/**
 * CSS 미디어 쿼리 일치 여부. 서버 렌더링과 하이드레이션 첫 렌더는 false다.
 */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (change) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', change);
      return () => list.removeEventListener('change', change);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
