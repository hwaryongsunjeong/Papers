import { z } from 'zod';
import {
  workNoteChecklistSchema,
  workNoteSlugSchema,
  workNoteItemParamsSchema,
  setWorkNoteCheckSchema,
  type AuthSession,
  type WorkNoteSlug,
} from '@papers/schemas';
import { documentRequest } from '@/features/documents/api/documents-v2';
export const workNoteKey = ['document-v2', 'work-note-checklist'] as const;
const path = (slug: WorkNoteSlug) =>
  'me/work-notes/' + workNoteSlugSchema.parse(slug) + '/checklist';
export const getWorkNoteChecklist = (
  slug: WorkNoteSlug,
  signal?: AbortSignal,
) => documentRequest(path(slug), workNoteChecklistSchema, { signal });
export function setWorkNoteCheck(
  slug: WorkNoteSlug,
  item_id: string,
  checked: boolean,
  session: AuthSession,
) {
  workNoteItemParamsSchema.parse({ slug, item_id });
  return documentRequest(
    path(slug) + '/' + encodeURIComponent(item_id),
    z.void(),
    {
      method: 'PUT',
      body: setWorkNoteCheckSchema.parse({ checked }),
      csrf: session.csrf_token,
    },
  );
}
export const resetWorkNoteChecklist = (
  slug: WorkNoteSlug,
  session: AuthSession,
) =>
  documentRequest(path(slug), z.void(), {
    method: 'DELETE',
    csrf: session.csrf_token,
  });
