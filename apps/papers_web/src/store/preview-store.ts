'use client';
import { useSyncExternalStore } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { persist, type PersistStorage } from 'zustand/middleware';

/** Zustand persist adapter preserves legacy per-key storage and atomic failure reporting. */
type PreviewState = {
  /** 세션 저장소의 `pb-*` 키와 원문. */
  values: Record<string, string>;
  /** 마지막 쓰기가 실패했는지 (저장 공간 부족 등). 다음 성공한 쓰기에서 풀린다. */
  saveFailed: boolean;
};

const PREFIX = 'pb-';

function readAll(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const values: Record<string, string> = {};
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith(PREFIX)) {
        const raw = sessionStorage.getItem(key);
        if (raw !== null) values[key] = raw;
      }
    return values;
  } catch {
    return {};
  }
}

type PersistedPreview = Pick<PreviewState, 'values'>;
let persistedValues = readAll();
let skipPersistence = false;
const storage: PersistStorage<PersistedPreview> = {
  getItem: () => ({ state: { values: persistedValues }, version: 0 }),
  setItem: (_name, value) => {
    if (skipPersistence) return;
    const next = value.state.values;
    const before = persistedValues;
    const changed = [
      ...new Set([...Object.keys(before), ...Object.keys(next)]),
    ].filter((key) => before[key] !== next[key]);
    const done: string[] = [];
    try {
      for (const key of changed) {
        if (next[key] === undefined) sessionStorage.removeItem(key);
        else sessionStorage.setItem(key, next[key]);
        done.push(key);
      }
    } catch (error) {
      for (const key of done.reverse()) {
        try {
          if (before[key] === undefined) sessionStorage.removeItem(key);
          else sessionStorage.setItem(key, before[key]);
        } catch {
          /* Keep the in-memory snapshot and report the failed write. */
        }
      }
      throw error;
    }
    persistedValues = next;
  },
  removeItem: () =>
    storage.setItem('preview', { state: { values: {} }, version: 0 }),
};
export const previewStore = createStore<PreviewState>()(
  persist(
    (): PreviewState => ({ values: persistedValues, saveFailed: false }),
    {
      name: 'preview',
      storage,
      partialize: ({ values }) => ({ values }),
    },
  ),
);

/** 원문을 읽는다. 없으면 null. */
export function readRaw(key: string): string | null {
  return previewStore.getState().values[key] ?? null;
}

/** JSON으로 읽는다. 없거나 깨졌으면 fallback. */
export function readJson<T>(key: string, fallback: T): T {
  const raw = readRaw(key);
  if (raw === null) return fallback;
  try {
    return (JSON.parse(raw) as T) ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * 여러 키를 한 번에 쓴다(null은 삭제). 하나라도 실패하면 이미 쓴 키를 되돌리고 false.
 */
export function writeRawMany(entries: [string, string | null][]): boolean {
  const values = { ...previewStore.getState().values };
  for (const [key, raw] of entries)
    if (raw === null) delete values[key];
    else values[key] = raw;
  // Persist before notifying subscribers, so a failed transaction never exposes
  // optimistic values to another screen. The middleware skips only this replay.
  let saved = false;
  try {
    storage.setItem('preview', { state: { values }, version: 0 });
    saved = true;
  } catch {
    /* Report through the same store as successful writes. */
  }
  skipPersistence = true;
  try {
    previewStore.setState(
      saved ? { values, saveFailed: false } : { saveFailed: true },
    );
  } finally {
    skipPersistence = false;
  }
  return saved;
}

export function writeRaw(key: string, raw: string | null): boolean {
  return writeRawMany([[key, raw]]);
}

export function writeJson(key: string, value: unknown): boolean {
  return writeRaw(key, JSON.stringify(value));
}

/** prefix로 시작하는 저장 키 목록. */
export function storedKeys(prefix: string): string[] {
  return Object.keys(previewStore.getState().values).filter((key) =>
    key.startsWith(prefix),
  );
}

/** 스토어 변경 구독. useSyncExternalStore와 함께 쓴다. */
export function subscribePreview(listener: () => void) {
  return previewStore.subscribe(listener);
}

/**
 * 원문 구독 훅. 서버 렌더링과 하이드레이션 첫 렌더는 null을 돌려줘 서버 HTML과 맞춘다.
 */
export function usePreviewRaw(key: string): string | null {
  return useSyncExternalStore(
    subscribePreview,
    () => readRaw(key),
    () => null,
  );
}

export function useSaveFailed() {
  return useStore(previewStore, (state) => state.saveFailed);
}
