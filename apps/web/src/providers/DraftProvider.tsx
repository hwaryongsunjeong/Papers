'use client';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { watchDraftOwner } from '@/lib/api/draft-owner';
import type { ServerDocument } from '@/lib/api/types';
export type UncertainComment = {
  body: string;
  parentId: string | null;
  previous: string[];
  checks: number;
};
export type WorkspaceDraft = {
  spaceId: string;
  doc: ServerDocument;
  dirty: boolean;
  commentBody: string;
  replyTo: string;
  uncertainComment: UncertainComment | null;
};
type DraftStore = Map<string, WorkspaceDraft>;
const Context = createContext<DraftStore | null>(null);
/** Tab memory only. Each principal can recover only their own unsaved draft. */
export function DraftProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [drafts] = useState<DraftStore>(() => new Map());
  useEffect(() => {
    const owner = watchDraftOwner(client);
    const warn = (event: BeforeUnloadEvent) => {
      if (owner.hasDraft(drafts)) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      owner.unsubscribe();
      window.removeEventListener('beforeunload', warn);
    };
  }, [drafts, client]);
  return <Context.Provider value={drafts}>{children}</Context.Provider>;
}
export function useWorkspaceDrafts() {
  const store = useContext(Context);
  if (!store) throw new Error('DraftProvider is required');
  return store;
}
