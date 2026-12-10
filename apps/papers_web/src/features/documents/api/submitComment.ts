import { api } from '@/lib/api/client';
import {
  commentSchema,
  commentInputSchema,
  type Comment,
} from '../schemas/document';
import { readDocumentComments } from './documents';
export type { Comment } from '../schemas/document';
export async function submitComment(
  path: string,
  csrf: string,
  body: string,
  parentId: string | null,
  accepted: (comment: Comment) => void,
) {
  const comment = await api('document', path, {
    method: 'POST',
    csrf,
    body: commentInputSchema.parse({ body, parentId }),
    schema: commentSchema,
  });
  // Reset the composer as soon as the write is acknowledged, even if reloading fails.
  accepted(comment);
  try {
    return { items: (await readDocumentComments(path)).items };
  } catch {
    return { refreshFailed: true as const };
  }
}
