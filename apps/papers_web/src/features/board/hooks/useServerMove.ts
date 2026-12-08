'use client';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import { toast } from '@/store/toast-store';
import { BoardMoveError, moveDocument } from '../api/move';
import type { MoveInput } from '../schemas/move';

export function useServerMove(id: string, target: string, close: () => void) {
  const product = useProduct()!;
  const client = useQueryClient();
  const doc = product.space?.docs.find((doc) => doc.id === id);
  const [expectedVersion, setExpectedVersion] = useState(doc?.version);
  const [reviewer, setReviewer] = useState(doc?.reviewerId ?? '');
  const [reason, setReason] = useState('');
  const userId = product.account.user!.id;
  const mutation = useApiMutation<MoveInput, void>({
    mutationFn: (input, csrf) => moveDocument(client, userId, input, csrf),
    invalidate: () => [['private', userId]],
    errorToast: false,
    onSuccess: close,
    onError: (error) => {
      if (error instanceof BoardMoveError && error.savedVersion !== undefined)
        setExpectedVersion(error.savedVersion);
      if (error instanceof BoardMoveError && error.status === 409) {
        void client.invalidateQueries({ queryKey: ['private', userId] });
        toast.error(error.message);
        close();
      }
    },
  });
  return {
    doc,
    reviewer,
    setReviewer,
    reason,
    setReason,
    reviewers: product.members.filter(
      (m) =>
        m.role === 'leader' && m.status === 'active' && m.id !== doc?.authorId,
    ),
    busy: mutation.isPending,
    error: mutation.error?.message,
    submit: () => {
      if (mutation.isPending || expectedVersion === undefined || !product.space)
        return;
      // The schema validates the target at the API boundary as well.
      if (target !== '검토대기' && target !== '확정' && target !== '반려')
        return;
      mutation.mutate({
        id,
        spaceId: product.space.id,
        target,
        expectedVersion,
        reviewer,
        reason,
      });
    },
  };
}
