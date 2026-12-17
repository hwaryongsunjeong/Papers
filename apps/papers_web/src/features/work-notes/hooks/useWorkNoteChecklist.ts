'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { WorkNoteSlug } from '@papers/schemas';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  workNoteKey,
  getWorkNoteChecklist,
  setWorkNoteCheck,
  resetWorkNoteChecklist,
} from '../api/work-notes-v2';
export function useWorkNoteChecklist(slug: WorkNoteSlug) {
  const session = useAuthenticatedIdentity();
  const [preview, setPreview] = useState<string[]>([]);
  const client = useQueryClient();
  const key = [...workNoteKey, session?.user.id, slug];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getWorkNoteChecklist(slug, signal),
    enabled: !!session,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const mutation = useMutation({
    mutationFn: async (change: { item: string; checked: boolean } | null) => {
      if (!session) return;
      if (change)
        await setWorkNoteCheck(slug, change.item, change.checked, session);
      else await resetWorkNoteChecklist(slug, session);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    retry: false,
  });
  return {
    checked: session ? (query.data?.checked_item_ids ?? []) : preview,
    loading: !!session && query.isPending,
    saving: mutation.isPending,
    disabled:
      !!session &&
      (query.isPending ||
        query.isError ||
        query.isFetching ||
        mutation.isPending),
    error: query.error?.message || mutation.error?.message,
    retry: () => {
      mutation.reset();
      void query.refetch();
    },
    set(item: string, checked: boolean) {
      if (session) mutation.mutate({ item, checked });
      else
        setPreview((current) =>
          checked
            ? [...new Set([...current, item])]
            : current.filter((id) => id !== item),
        );
    },
    reset() {
      if (session) mutation.mutate(null);
      else setPreview([]);
    },
  };
}
