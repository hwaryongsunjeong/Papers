import type { EditorBlock as PartialBlock } from '@/features/editor/components/editorSchema';
export type DocComment = {
  id: string;
  author: string;
  role: string;
  text: string;
  createdAt?: string;
  updatedAt?: string;
  replyTo?: string;
  kind?: 'rejection';
};
export type Doc = {
  author?: string;
  title: string;
  body: string;
  sections?: { heading: string; blocks: PartialBlock[] }[];
  status: string;
  reviewer: string;
  priority: string;
  cc: string[];
  reason: string;
  history?: string[];
  comments: (string | DocComment)[];
  templateId?: string;
};
export function destinations(status: string) {
  if (status === '검토대기') return ['확정', '반려'];
  if (status === '작성한 문서' || status === '반려') return ['검토대기'];
  return [];
}

export function transition(
  doc: Doc,
  target: string,
  reviewer = doc.reviewer,
  reason = '',
): Doc | null {
  if (
    !destinations(doc.status).includes(target) ||
    (target === '검토대기' && !reviewer) ||
    (target === '반려' && !reason.trim())
  )
    return null;
  const history = doc.reason
    ? [...(doc.history ?? []), doc.reason]
    : doc.history;
  return {
    ...doc,
    status: target,
    reviewer,
    history,
    reason: target === '반려' ? reason.trim() : '',
    comments:
      target === '반려'
        ? [
            ...doc.comments,
            {
              id: crypto.randomUUID(),
              author: reviewer,
              role: '리뷰어',
              text: reason.trim(),
              kind: 'rejection',
              createdAt: new Date().toISOString(),
            },
          ]
        : doc.comments,
  };
}
