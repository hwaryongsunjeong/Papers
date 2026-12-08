'use client';
import { useSyncExternalStore } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

/**
 * 브라우저 세션 저장소(`pb-*` 키)에 닿는 유일한 모듈 (웹 기반 공사 2단계).
 *
 * 서버가 없는 프리뷰·초안 데이터는 세션 저장소에 남는다. 컴포넌트와 모델은 저장소를 직접
 * 만지지 않고 이 Zustand 스토어를 거친다. 스토어는 키별 원문(JSON 문자열)을 들고 있고,
 * 쓸 때 세션 저장소에 바로 써 넣는다(write-through).
 *
 * persist 미들웨어 대신 직접 쓰는 이유: 기존 키 형식(`pb-ui-*`, `pb-spaces` …)과
 * 저장 실패를 화면에 알리는 동작을 그대로 지키기 위해서다. persist는 상태를 키 하나에
 * 묶어 저장해 기존 세션 데이터·키 스캔(문서 목록)과 맞지 않는다.
 */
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

export const previewStore = createStore<PreviewState>(() => ({
  values: readAll(),
  saveFailed: false,
}));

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
  const before = previewStore.getState().values;
  const done: string[] = [];
  try {
    for (const [key, raw] of entries) {
      if (raw === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, raw);
      done.push(key);
    }
  } catch {
    try {
      for (const key of done)
        if (before[key] === undefined) sessionStorage.removeItem(key);
        else sessionStorage.setItem(key, before[key]);
    } catch {
      // 되돌리기도 실패하면 스토어는 이전 값을 유지하고 실패만 알린다.
    }
    previewStore.setState({ saveFailed: true });
    return false;
  }
  const values = { ...before };
  for (const [key, raw] of entries)
    if (raw === null) delete values[key];
    else values[key] = raw;
  previewStore.setState({ values, saveFailed: false });
  return true;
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
