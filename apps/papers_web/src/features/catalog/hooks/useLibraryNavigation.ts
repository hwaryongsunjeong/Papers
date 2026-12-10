'use client';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
export function useLibraryNavigation({
  chosen,
  filtered,
  draft,
  select,
  tab,
  query,
}: {
  chosen: string;
  filtered: string[];
  draft: unknown;
  select: (value: string) => void;
  tab: string;
  query: string;
}) {
  const gallery = useRef<HTMLDivElement>(null);
  const filters = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const previousSelection = useRef(chosen);
  const focusSelection = useCallback((id: string) => {
    const card = gallery.current?.querySelector<HTMLElement>(
      '[data-library-id="' + CSS.escape(id) + '"]',
    );
    const filter = filters.current?.querySelector<HTMLElement>(
      '[role="tab"][data-state="active"]',
    );
    (card ?? filter ?? searchInput.current)?.focus({ preventScroll: true });
  }, []);
  // A filter only clears the selection when its card actually leaves the list.
  if (chosen && !filtered.includes(chosen)) select('');
  useLayoutEffect(() => {
    if (
      !chosen &&
      previousSelection.current &&
      document.activeElement === document.body
    )
      focusSelection(previousSelection.current);
    previousSelection.current = chosen;
  }, [chosen, focusSelection]);
  useEffect(() => {
    if (!chosen || draft) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      select('');
      focusSelection(chosen);
    };
    document.addEventListener('keydown', onEscape);
    return () => document.removeEventListener('keydown', onEscape);
  }, [chosen, draft, focusSelection, select]);
  const [pageWindow, setPageWindow] = useState({ key: '', count: 15 });
  const pageKey = tab + '/' + query;
  const visibleCount = pageWindow.key === pageKey ? pageWindow.count : 15;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = sentinel.current;
    if (!target || visibleCount >= filtered.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting)
          setPageWindow({
            key: pageKey,
            count: Math.min(visibleCount + 15, filtered.length),
          });
      },
      { rootMargin: '120px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [pageKey, visibleCount, filtered.length]);
  return {
    gallery,
    filters,
    searchInput,
    previousSelection,
    focusSelection,
    pageWindow,
    setPageWindow,
    pageKey,
    visibleCount,
    sentinel,
  };
}
