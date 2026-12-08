'use client';

import { UserAvatar } from '@/components/common/UserAvatar';
import type { DocComment } from '@/features/documents/utils/document';
import type { DocumentCommentsState } from '../hooks/useDocumentComments';
export function DocumentCommentEntry({ state, comment, reply = false }: { state: DocumentCommentsState; comment: DocComment; reply?: boolean }) {
 const { setReplyTo, setError, viewer, input, comments } = state;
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
            {comment.createdAt && (
              <time dateTime={comment.createdAt}>
                {new Date(comment.createdAt).toLocaleTimeString('ko-KR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </time>
            )}
          </div>
          {comment.kind === 'rejection' && (
            <strong className="inline-block mt-2 text-[#b15827] text-xs">반려 사유</strong>
          )}
          <p>{comment.text}</p>
          {!reply && (
            <div className="flex justify-end items-center min-h-[26px] mt-1.5 [&>small]:text-[#96909b] [&>small]:text-[10px]">
              {comments.some((c) => c.replyTo === comment.id) ? (
                <small>작성자 답글 완료</small>
              ) : (
                <button
                  type="button"
                  className="inline-flex items-center h-[22px] min-h-[26px] leading-[18px] text-xs py-0.5 px-1.5 border-0 text-[#7a1f2e] bg-transparent opacity-100 static disabled:text-[#a9a4ad] disabled:cursor-default"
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
              )}
            </div>
          )}
        </div>
      </article>
    );
}
