'use client';
import { useCallback, useSyncExternalStore } from 'react';
import { useLearner } from '@/components/LearnerProvider';
const eventName = 'edupapers-preview-progress';
type Store = Record<string, string[]>;
export function decodeProgress(raw: string): Store {
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(
      Object.entries(value).filter(
        ([key, ids]) =>
          /^[a-zA-Z0-9_-]{1,20}$/.test(key) &&
          Array.isArray(ids) &&
          ids.every(
            (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,20}$/.test(id),
          ),
      ),
    );
  } catch {
    return {};
  }
}
function read(key: string) {
  try {
    return localStorage.getItem(key) ?? '{}';
  } catch {
    return '{}';
  }
}
// Preview completion is isolated by learner and never changes server enrollment data.
export function useCompleted() {
  const { selected, enrollments } = useLearner();
  const id = selected?.user_id;
  const key = `edupapers-preview-completed:${id ?? 'none'}`;
  const subscribe = useCallback(
    (listener: () => void) => {
      const storage = (event: StorageEvent) => {
        if (event.key === key || event.key === null) listener();
      };
      window.addEventListener('storage', storage);
      window.addEventListener(eventName, listener);
      return () => {
        window.removeEventListener('storage', storage);
        window.removeEventListener(eventName, listener);
      };
    },
    [key],
  );
  const getSnapshot = useCallback(() => (id ? read(key) : '{}'), [key, id]);
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => '{}');
  const store = decodeProgress(raw);
  return {
    completed: (courseId: string) => [
      ...new Set([
        ...(enrollments?.find((e) => e.track_id === courseId)
          ?.completed_content_ids ?? []),
        ...(store[courseId] ?? []),
      ]),
    ],
    enrolled: (courseId: string) =>
      Boolean(enrollments?.some((e) => e.track_id === courseId)),
    markComplete: (courseId: string, lessonId: string) => {
      if (!id) return;
      const current = decodeProgress(read(key));
      current[courseId] = [
        ...new Set([...(current[courseId] ?? []), lessonId]),
      ];
      try {
        localStorage.setItem(key, JSON.stringify(current));
      } catch {
        /* Preview storage is optional. */
      }
      window.dispatchEvent(new Event(eventName));
    },
  };
}
