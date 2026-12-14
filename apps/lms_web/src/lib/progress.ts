'use client';
import { useSyncExternalStore } from 'react';
import { enrollments } from '@/data/learner';

// 학습 완료 표시는 백엔드 연결 전까지 브라우저 localStorage에 둔다.
// 서버 렌더링과 첫 그림에는 더미 수강 현황(enrollments)을 쓴다.
const key = 'edupapers-completed';
type Store = Record<string, string[]>;
const seed: Store = Object.fromEntries(
  Object.entries(enrollments).map(([id, e]) => [id, e.completed]),
);
const seedRaw = JSON.stringify(seed);
const listeners = new Set<() => void>();

function readRaw() {
  try {
    return localStorage.getItem(key) ?? seedRaw;
  } catch {
    return seedRaw;
  }
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => event.key === key && listener();
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** 강좌별 완료한 수업 id. markComplete로 완료를 기록한다. */
export function useCompleted() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => seedRaw);
  const store = JSON.parse(raw) as Store;
  function markComplete(courseId: string, lessonId: string) {
    const current = JSON.parse(readRaw()) as Store;
    const list = current[courseId] ?? [];
    if (list.includes(lessonId)) return;
    current[courseId] = [...list, lessonId];
    try {
      localStorage.setItem(key, JSON.stringify(current));
    } catch {
      /* 저장할 수 없어도 화면은 계속 쓴다 */
    }
    listeners.forEach((listener) => listener());
  }
  return {
    completed: (courseId: string) => store[courseId] ?? [],
    enrolled: (courseId: string) => courseId in store,
    markComplete,
  };
}
