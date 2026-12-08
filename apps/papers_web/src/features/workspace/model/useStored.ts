import {
  readRaw,
  subscribePreview,
  usePreviewRaw,
  writeJson,
} from '@/lib/storage/preview-store';

/** 프리뷰 저장소 변경 구독. useSyncExternalStore와 함께 쓴다 (lib/storage/preview-store). */
export function subscribe(listener: () => void) {
  return subscribePreview(listener);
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
  const legacy = legacyKey && legacyKey !== key ? 'pb-ui-' + legacyKey : null;
  const primary = usePreviewRaw('pb-ui-' + key);
  const secondary = usePreviewRaw(legacy ?? 'pb-ui-' + key);
  const raw = primary ?? (legacy ? secondary : null);
  const value = parseStored(raw, fallback);
  return [
    value,
    (next) => {
      const currentRaw =
        readRaw('pb-ui-' + key) ?? (legacy ? readRaw(legacy) : null);
      const current = parseStored(currentRaw, fallback);
      const resolved =
        typeof next === 'function'
          ? (next as (current: T) => T)(current)
          : next;
      if (typeof next === 'function' && resolved === current) return true;
      return writeJson('pb-ui-' + key, resolved);
    },
  ];
}
