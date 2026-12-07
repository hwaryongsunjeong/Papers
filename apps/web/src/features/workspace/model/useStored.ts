import { useSyncExternalStore } from 'react';
import { save } from '@/features/workspace/model/fixtures';
export function subscribe(listener: () => void) {
  window.addEventListener('pb-storage', listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener('pb-storage', listener);
    window.removeEventListener('storage', listener);
  };
}
function parseStored<T>(raw: string | null | undefined, fallback: T): T {
  try {
    return raw ? (JSON.parse(raw) ?? fallback) : fallback;
  } catch {
    return fallback;
  }
}

export function useStored<T>(
  key: string,
  fallback: T,
  legacyKey?: string,
): [T, (next: T | ((current: T) => T)) => boolean] {
  const snapshot = () => {
    try {
      return (
        sessionStorage.getItem('pb-ui-' + key) ??
        (legacyKey && legacyKey !== key
          ? sessionStorage.getItem('pb-ui-' + legacyKey)
          : null)
      );
    } catch {
      return null;
    }
  };
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const value = parseStored(raw, fallback);
  return [
    value,
    (next) => {
      const current = parseStored(snapshot(), fallback);
      const resolved =
        typeof next === 'function'
          ? (next as (current: T) => T)(current)
          : next;
      if (typeof next === 'function' && resolved === current) return true;
      if (!save(key, resolved)) return false;
      window.dispatchEvent(new Event('pb-storage'));
      return true;
    },
  ];
}
