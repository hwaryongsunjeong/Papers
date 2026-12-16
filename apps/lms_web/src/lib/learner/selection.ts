'use client';
import { useSyncExternalStore } from 'react';
const key = 'edupapers-selected-learner';
const eventName = 'edupapers-learner-selection';
let memory = '';
function read() {
  try {
    return localStorage.getItem(key) ?? memory;
  } catch {
    return memory;
  }
}
function subscribe(listener: () => void) {
  const storage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) {
      memory = '';
      listener();
    }
  };
  window.addEventListener('storage', storage);
  window.addEventListener(eventName, listener);
  return () => {
    window.removeEventListener('storage', storage);
    window.removeEventListener(eventName, listener);
  };
}
export function useLearnerSelection() {
  const selected = useSyncExternalStore(subscribe, read, () => '');
  return [
    selected,
    (id: string) => {
      memory = id;
      try {
        localStorage.setItem(key, id);
      } catch {
        /* Current tab still works without persistence. */
      }
      window.dispatchEvent(new Event(eventName));
    },
  ] as const;
}
