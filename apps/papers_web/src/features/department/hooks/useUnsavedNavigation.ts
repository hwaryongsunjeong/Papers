'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

/** In-app navigation uses our save dialog; browser unload uses its native prompt. */
export function useUnsavedNavigation(
  dirty: boolean,
  save: () => boolean,
  onLeave: () => void,
) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);
  const state = useRef({ dirty, save, onLeave });
  useEffect(() => {
    state.current = { dirty, save, onLeave };
  }, [dirty, save, onLeave]);
  const guard = useRef(false);
  const bypass = useRef(false);
  const request = (action: () => void) => {
    if (!state.current.dirty) {
      action();
      return;
    }
    pending.current = action;
    setOpen(true);
  };
  useEffect(() => {
    if (!dirty || guard.current) return;
    // Same-URL entry lets Back stop before unmounting the editor.
    history.pushState(
      { ...history.state, papersDraftGuard: true },
      '',
      location.href,
    );
    guard.current = true;
  }, [dirty]);
  useEffect(() => {
    const unload = (event: BeforeUnloadEvent) => {
      if (!state.current.dirty || bypass.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    const click = (event: MouseEvent) => {
      if (
        bypass.current ||
        !state.current.dirty ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>('a[href]')
          : null;
      if (
        !link ||
        link.target === '_blank' ||
        link.hasAttribute('download') ||
        link.href === location.href
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      window.dispatchEvent(new Event('papers:navigation-blocked'));
      pending.current = () => {
        if (link.origin === location.origin)
          router.push(link.pathname + link.search + link.hash);
        else location.assign(link.href);
      };
      setOpen(true);
    };
    const pop = () => {
      if (bypass.current) return;
      if (!guard.current) return;
      guard.current = false;
      if (!state.current.dirty) return;
      history.pushState(
        { ...history.state, papersDraftGuard: true },
        '',
        location.href,
      );
      guard.current = true;
      pending.current = () => history.back();
      setOpen(true);
    };
    const programmatic = (event: Event) => {
      if (!state.current.dirty || bypass.current) return;
      event.preventDefault();
      pending.current = (event as CustomEvent<() => void>).detail;
      setOpen(true);
    };
    window.addEventListener('papers:before-navigation', programmatic);
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', click, true);
    window.addEventListener('popstate', pop);
    return () => {
      window.removeEventListener('papers:before-navigation', programmatic);
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', click, true);
      window.removeEventListener('popstate', pop);
    };
  }, [router]);
  useEffect(() => {
    if (!dirty && guard.current) {
      guard.current = false;
      history.back();
    }
  }, [dirty]);
  return {
    open,
    request,
    cancel() {
      setOpen(false);
      pending.current = null;
    },
    leave(shouldSave: boolean) {
      if (shouldSave && !state.current.save()) return;
      state.current.dirty = false;
      state.current.onLeave();
      bypass.current = true;
      setOpen(false);
      const action = pending.current;
      pending.current = null;
      const proceed = () => {
        action?.();
        setTimeout(() => {
          bypass.current = false;
        }, 100);
      };
      if (guard.current) {
        guard.current = false;
        window.addEventListener('popstate', proceed, { once: true });
        history.back();
      } else proceed();
    },
  };
}
