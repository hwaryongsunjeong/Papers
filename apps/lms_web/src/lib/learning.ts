'use client';
import { useSyncExternalStore } from 'react';
import {
  lmsEventSchema,
  lmsEventResultSchema,
  lmsQuizSubmitSchema,
  lmsQuizResultSchema,
  lmsLearningContentSchema,
  lmsContentProgressSchema,
  type LmsEvent,
  type LmsQuizSubmit,
} from '@papers/schemas';
export function deviceOS(): LmsEvent['device_os'] {
  const ua = navigator.userAgent;
  return /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad/i.test(ua)
      ? 'iOS'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Other';
}
export function eventBase(user_id: string, content_id: string) {
  return {
    user_id,
    content_id,
    log_id: crypto.randomUUID(),
    event_time: new Date().toISOString(),
    device_os: deviceOS(),
  };
}
async function read<T>(
  path: string,
  schema: { parse: (v: unknown) => T },
  signal: AbortSignal,
) {
  const r = await fetch('/api/catalog/' + path, { signal, cache: 'no-store' });
  if (!r.ok) throw new Error('학습 정보를 불러오지 못했습니다.');
  return schema.parse(await r.json());
}
export const getContent = (id: string, signal: AbortSignal) =>
  read('contents/' + encodeURIComponent(id), lmsLearningContentSchema, signal);
export const getProgress = (user: string, id: string, signal: AbortSignal) =>
  read(
    `learners/${encodeURIComponent(user)}/contents/${encodeURIComponent(id)}/progress`,
    lmsContentProgressSchema,
    signal,
  );
class LearningWriteError extends Error {
  constructor(readonly status: number) {
    super('학습 기록을 저장하지 못했습니다. 다시 시도해 주세요.');
  }
}
async function post<T>(
  path: string,
  body: unknown,
  schema: { parse: (v: unknown) => T },
) {
  const r = await fetch('/api/catalog/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new LearningWriteError(r.status);
  return schema.parse(await r.json());
}
export const submitQuiz = (input: LmsQuizSubmit) =>
  post(
    `learners/${input.user_id}/quiz-submissions`,
    lmsQuizSubmitSchema.parse(input),
    lmsQuizResultSchema,
  );
const key = 'edupapers-learning-pending-v1';
let queue: LmsEvent[] = [],
  loaded = false,
  running = false,
  failed = false,
  snapshot = 'idle';
let invalid = false;
const listeners = new Set<() => void>();
function notify() {
  snapshot = invalid
    ? 'invalid'
    : failed
      ? 'error'
      : queue.length
        ? 'saving'
        : 'idle';
  for (const cb of listeners) cb();
}
function persist() {
  try {
    sessionStorage.setItem(key, JSON.stringify(queue));
  } catch {
    /* In-memory retries remain available. */
  }
}
function load() {
  if (loaded) return;
  loaded = true;
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? '[]');
    if (Array.isArray(value)) queue = value.map((v) => lmsEventSchema.parse(v));
  } catch {
    queue = [];
  }
  notify();
}
async function flush() {
  if (running || failed) return;
  running = true;
  try {
    while (queue.length) {
      await post(
        `learners/${queue[0].user_id}/events`,
        queue[0],
        lmsEventResultSchema,
      );
      queue.shift();
      persist();
      notify();
      window.dispatchEvent(new Event('lms-learning-saved'));
    }
  } catch (error) {
    invalid =
      error instanceof LearningWriteError &&
      [400, 404, 409].includes(error.status);
    failed = true;
    notify();
  } finally {
    running = false;
  }
}
export function recordEvent(input: LmsEvent) {
  load();
  const parsed = lmsEventSchema.parse(input);
  if (queue.some((e) => e.log_id === parsed.log_id)) return;
  queue.push(parsed);
  persist();
  notify();
  void flush();
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  load();
  void flush();
  return () => {
    listeners.delete(cb);
  };
}
export function useLearningSave() {
  const status = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => 'idle',
  );
  return {
    status,
    discard: () => {
      if (!invalid) return;
      queue.shift();
      persist();
      invalid = false;
      failed = false;
      notify();
      void flush();
    },
    retry: () => {
      invalid = false;
      failed = false;
      notify();
      void flush();
    },
  };
}
export function courseStart(user: string, content: string) {
  const id = 'lms-course-session:' + user + ':' + content;
  try {
    if (sessionStorage.getItem(id)) return;
  } catch {
    /* Continue with in-memory recording. */
  }
  const event = {
    ...eventBase(user, content),
    event_name: 'course_start' as const,
  };
  recordEvent(event);
  try {
    sessionStorage.setItem(id, event.log_id);
  } catch {
    /* Session deduplication is unavailable when storage is blocked. */
  }
}
