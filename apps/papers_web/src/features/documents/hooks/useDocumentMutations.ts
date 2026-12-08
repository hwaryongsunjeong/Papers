'use client';

import { useApiMutation } from '@/lib/api/use-api-mutation';
import {
  createServerDocument,
  saveServerDocument,
  transitionServerDocument,
  deleteServerDocument,
} from '../api/documents';
import type {
  CreateDocumentInput,
  SaveDocumentInput,
} from '../schemas/document';

// The connected workspace retains its operation lock and draft-conflict handling.
// Mutations own writes; successful writes invalidate this user's private queries.
export function useDocumentMutations(userId?: string) {
  const invalidate = () => (userId ? [['private', userId]] : []);
  const create = useApiMutation({
    mutationFn: (
      { spaceId, input }: { spaceId: string; input: CreateDocumentInput },
      csrf,
    ) => createServerDocument(spaceId, input, csrf),
    invalidate,
    errorToast: false,
  });
  const save = useApiMutation({
    mutationFn: (
      {
        spaceId,
        id,
        input,
      }: { spaceId: string; id: string; input: SaveDocumentInput },
      csrf,
    ) => saveServerDocument(spaceId, id, input, csrf),
    invalidate,
    errorToast: false,
  });
  const transition = useApiMutation({
    mutationFn: (
      {
        spaceId,
        id,
        action,
        version,
        reason,
      }: {
        spaceId: string;
        id: string;
        action: 'review-request' | 'approve' | 'reject';
        version: number;
        reason?: string;
      },
      csrf,
    ) => transitionServerDocument(spaceId, id, action, version, reason, csrf),
    invalidate,
    errorToast: false,
  });
  const remove = useApiMutation({
    mutationFn: (
      {
        spaceId,
        id,
        version,
      }: { spaceId: string; id: string; version: number },
      csrf,
    ) => deleteServerDocument(spaceId, id, version, csrf),
    invalidate,
    errorToast: false,
  });
  return { create, save, transition, remove };
}
