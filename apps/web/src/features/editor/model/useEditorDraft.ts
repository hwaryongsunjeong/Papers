import { useEffect, useRef, useState } from 'react';
import type { Doc } from '@/features/documents/model/useDocument';

export function useEditorDraft(
  saved: Doc,
  persist: (value: Doc) => boolean,
  paused = false,
) {
  const [pending, setPending] = useState<Partial<Doc> | null>(null);
  const [state, setState] = useState<'saved' | 'saving' | 'error'>('saved');
  const latest = useRef({ saved, persist });
  useEffect(() => {
    latest.current = { saved, persist };
  }, [saved, persist]);
  useEffect(() => {
    if (!pending || paused) return;
    const timer = window.setTimeout(() => {
      const current = latest.current;
      if (current.persist({ ...current.saved, ...pending })) {
        setPending((value) => (value === pending ? null : value));
        setState('saved');
      } else setState('error');
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [pending, paused]);
  useEffect(() => {
    if (!pending) return;
    const preventLoss = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', preventLoss);
    return () => window.removeEventListener('beforeunload', preventLoss);
  }, [pending]);
  const update = (change: Partial<Doc>) => {
    setPending((current) => ({ ...current, ...change }));
    setState('saving');
    return true;
  };
  const save = (change: Partial<Doc> = {}) => {
    const next = { ...saved, ...pending, ...change };
    if (!persist(next)) {
      setPending((current) => ({ ...current, ...change }));
      setState('error');
      return false;
    }
    setPending(null);
    setState('saved');
    return true;
  };
  return {
    doc: pending ? { ...saved, ...pending } : saved,
    dirty: pending !== null,
    state,
    update,
    save,
    discard: () => {
      setPending(null);
      setState('saved');
    },
  };
}
