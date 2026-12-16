'use client';
import { useCallback, useEffect, useState } from 'react';
export function useCatalog<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
  keepData = false,
) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    key: string;
    attempt: number;
    data?: T;
    error?: unknown;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ key, attempt, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ key, attempt, error });
      });
    return () => controller.abort();
  }, [key, attempt, load]);
  const current =
    state?.key === key && state.attempt === attempt ? state : undefined;
  return {
    data:
      current?.data ??
      (keepData && state?.key === key ? state.data : undefined),
    error: current?.error,
    retry: useCallback(() => setAttempt((value) => value + 1), []),
  };
}
