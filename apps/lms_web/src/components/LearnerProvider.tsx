'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  type ReactNode,
} from 'react';
import type { LmsLearner, LmsEnrollment } from '@papers/schemas';
import { getEnrollments, getLearners } from '@/lib/catalog/api';
import { useCatalog } from '@/lib/catalog/use-catalog';
import { useLearnerSelection } from '@/lib/learner/selection';
type State = {
  learners?: LmsLearner[];
  selected?: LmsLearner;
  select: (id: string) => void;
  error?: unknown;
  retry: () => void;
  enrollments?: LmsEnrollment[];
  enrollmentError?: unknown;
  retryEnrollments: () => void;
};
const Context = createContext<State | null>(null);
export function LearnerProvider({ children }: { children: ReactNode }) {
  const profiles = useCatalog('learners', getLearners, true);
  const [saved, setSaved] = useLearnerSelection();
  const selected =
    profiles.data?.items.find((item) => item.user_id === saved) ??
    profiles.data?.items[0];
  const userId = selected?.user_id;
  const load = useCallback(
    (signal: AbortSignal) =>
      userId ? getEnrollments(userId, signal) : Promise.resolve({ items: [] }),
    [userId],
  );
  const enrollments = useCatalog(userId ?? '', load, true);
  const refreshEnrollments = enrollments.retry;
  useEffect(() => {
    const refresh = () => refreshEnrollments();
    window.addEventListener('lms-learning-saved', refresh);
    return () => window.removeEventListener('lms-learning-saved', refresh);
  }, [refreshEnrollments]);
  return (
    <Context.Provider
      value={{
        learners: profiles.data?.items,
        selected,
        select: (id) => {
          if (profiles.data?.items.some((item) => item.user_id === id))
            setSaved(id);
        },
        error: profiles.error,
        retry: profiles.retry,
        enrollments: userId ? enrollments.data?.items : undefined,
        enrollmentError: enrollments.error,
        retryEnrollments: enrollments.retry,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useLearner() {
  const value = useContext(Context);
  if (!value) throw new Error('LearnerProvider is required');
  return value;
}
