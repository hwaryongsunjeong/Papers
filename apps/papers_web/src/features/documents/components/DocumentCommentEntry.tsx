'use client';

import { useState } from 'react';
import { Button } from '@/components/ui';
import { UserAvatar } from '@/components/common/UserAvatar';
import type { DocComment } from '@/features/documents/utils/document';
import type { DocumentCommentsState } from '../hooks/useDocumentComments';
export function DocumentCommentEntry({
  state,
  comment,
  reply = false,
}: {
  state: DocumentCommentsState;
  comment: DocComment;
  reply?: boolean;
}) {
  const { setReplyTo, setError, viewer, input, comments } = state;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.text);
  const saveEdit = () => {
    if (state.updateComment(comment.id, draft)) setEditing(false);
  };
  return (
    <article
      className="flex items-start gap-2.5 mb-0 [&>[data-slot=avatar]]:size-8 [&>[data-slot=avatar]]:shrink-0 [&>div]:min-w-0 [&>div]:flex-1 [&_p]:text-base [&_p]:leading-[23px] [&_p]:mt-[5px] [&_p]:mb-0 [&_p]:whitespace-pre-wrap [&_p]:[overflow-wrap:anywhere] data-[reply=true]:mt-3.5 data-[reply=true]:p-3 data-[reply=true]:ml-[26px] data-[reply=true]:border-l-2 data-[reply=true]:border-[#e6d3da] data-[reply=true]:rounded-r-[10px] data-[reply=true]:bg-[#faf7f8]"
      data-reply={reply}
      id={'comment-' + comment.id}
    >
      <UserAvatar name={comment.author} />
      <div>
        <div className="flex items-center gap-[7px] min-h-5 flex-wrap text-caption [&_b]:font-[650] [&>span]:py-0.5 [&>span]:px-[7px] [&>span]:rounded-[5px] [&>span]:bg-muted [&>span]:text-(--pb-text-tertiary) [&>span]:text-xs [&>span]:leading-4 [&>span[data-role=리뷰어]]:bg-(--pb-review-bg) [&>span[data-role=리뷰어]]:text-(--pb-review-fg) [&>span[data-role=참조자]]:bg-(--pb-weekly-bg) [&>span[data-role=참조자]]:text-(--pb-weekly-fg) [&_time]:text-xs [&_time]:text-(--pb-text-disabled)">
          <b>{comment.author}</b>
          <span data-role={comment.role}>{comment.role}</span>
          {(comment.createdAt || comment.updatedAt) && (
            <time dateTime={comment.updatedAt ?? comment.createdAt}>
              {comment.updatedAt && <>{'(수정) '} </>}
              {new Date(
                comment.updatedAt ?? comment.createdAt!,
              ).toLocaleTimeString('ko-KR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </time>
          )}
        </div>
        {comment.kind === 'rejection' && (
          <strong className="inline-block mt-2 text-[#b15827] text-xs">
            반려 사유
          </strong>
        )}
        {editing ? (
          <div className="mt-2 space-y-2">
            <textarea
              aria-label={reply ? '답글 수정' : '댓글 수정'}
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
                if (
                  e.key === 'Enter' &&
                  (e.metaKey || e.ctrlKey) &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  saveEdit();
                }
              }}
              className="w-full rounded-lg border border-border bg-background p-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setEditing(false)}
              >
                취소
              </Button>
              <Button size="sm" disabled={!draft.trim()} onClick={saveEdit}>
                저장
              </Button>
            </div>
          </div>
        ) : (
          <p>{comment.text}</p>
        )}
        {!editing && state.canEdit(comment) && (
          <button
            type="button"
            className="mt-1 border-0 bg-transparent p-0 text-xs text-muted-foreground hover:underline"
            onClick={() => {
              setDraft(comment.text);
              setEditing(true);
            }}
          >
            수정
          </button>
        )}
        {!reply && !comments.some((c) => c.replyTo === comment.id) && (
          <div className="flex justify-start items-center min-h-[26px] mt-1.5 [&>small]:text-[#96909b] [&>small]:text-[10px]">
            <button
              type="button"
              className="inline-flex items-center h-[22px] min-h-[26px] leading-[18px] text-xs py-0.5 px-0 border-0 text-[#7a1f2e] bg-transparent opacity-100 static disabled:text-[#a9a4ad] disabled:cursor-default"
              disabled={viewer !== '작성자'}
              onClick={() => {
                setReplyTo(comment.id);
                setError('');
                requestAnimationFrame(() =>
                  input.current?.focus({ preventScroll: true }),
                );
              }}
            >
              답글
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
