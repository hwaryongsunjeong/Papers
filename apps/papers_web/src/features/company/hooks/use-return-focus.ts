'use client';
import { useRef } from 'react';

/**
 * 대화상자를 연 요소로 포커스를 돌려준다. 그 요소가 사라졌거나 막혔으면
 * `fallback`(머리글 동작 버튼)으로 보낸다.
 */
export function useReturnFocus(fallback: string) {
  const target = useRef<HTMLElement | null>(null);
  return {
    capture() {
      if (document.activeElement instanceof HTMLElement)
        target.current = document.activeElement;
    },
    restore(event: Event) {
      event.preventDefault();
      const element = target.current;
      if (
        element?.isConnected &&
        !element.matches(':disabled') &&
        !element.closest('[inert]')
      ) {
        element.focus();
        if (document.activeElement === element) return;
      }
      document.querySelector<HTMLElement>(fallback)?.focus();
    },
  };
}
