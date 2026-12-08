import { useRef } from 'react';
import { submitComment } from '@/features/documents/api/submitComment';
import { ApiError } from '@/lib/api/client';
import type { ConnectedState } from '@/features/workspace/model/useConnectedWorkspace';
import type { FormEvent } from 'react';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import type { Comment } from '../schemas/document';
export function useServerComments(state: ConnectedState) {
  const {
    account,
    doc,
    comments,
    setComments,
    setError,
    replyTo,
    space,
    run,
    commentBody,
    uncertainComment: uncertain,
    setUncertainComment: setUncertain,
    discardComment,
  } = state;
  const commentInput = useRef<HTMLTextAreaElement>(null);
  const mutation = useApiMutation({
    mutationFn: ({ path, body, parentId, accepted }: {
      path: string; body: string; parentId: string | null; accepted: (comment: Comment) => void;
    }, csrf) => submitComment(path, csrf, body, parentId, accepted),
    invalidate: () => account?.user ? [['private', account.user.id]] : [],
    errorToast: false,
  });
  function submit(event: FormEvent<HTMLFormElement>) {
          event.preventDefault();
          if (uncertain || !space || !doc || !account?.user) return;
          const body = commentBody.trim();
          const parentId = replyTo || null;
          const previous = comments.map((c) => c.id);
          void run(async () => {
            try {
              const result = await mutation.mutateAsync({
                path: `/spaces/${space.id}/documents/${doc.id}/comments`, body, parentId,
                accepted: (comment) => {
                  discardComment();
                  setComments((current) => [...current, comment]);
                },
              });
              if (result.items) setComments(result.items);
              else
                setError(
                  '댓글은 저장됐지만 목록을 갱신하지 못했어요. 다시 등록하지 말고 목록을 새로 확인해 주세요.',
                );
            } catch (error) {
              if (
                error instanceof ApiError &&
                (error.status === 0 ||
                  error.status >= 500 ||
                  error.code === 'INVALID_RESPONSE')
              )
                setUncertain({ body, parentId, previous, checks: 0 });
              throw error;
            }
          });
  }
  return { commentInput, submit };
}
