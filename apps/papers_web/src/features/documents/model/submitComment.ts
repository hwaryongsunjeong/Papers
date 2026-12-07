import { api } from '@/lib/api/client';
export type Comment = {
  id: string;
  authorId: string;
  parentId: string | null;
  body: string;
};
export async function submitComment(
  path: string,
  csrf: string,
  body: string,
  parentId: string | null,
  accepted: (comment: Comment) => void,
) {
  const comment = await api<Comment>('document', path, {
    method: 'POST',
    csrf,
    body: { body, parentId },
  });
  // Reset the composer as soon as the write is acknowledged, even if reloading fails.
  accepted(comment);
  try {
    return { items: (await api<{ items: Comment[] }>('document', path)).items };
  } catch {
    return { refreshFailed: true as const };
  }
}
