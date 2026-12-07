import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { submitComment } from '@/features/documents/model/submitComment';
import { api, ApiError } from '@/lib/api/client';
import { inputClass } from '@/features/workspace/model/fields';
import type { ConnectedState } from '@/features/workspace/model/useConnectedWorkspace';

/** Server comment thread shared by the document editor, reader and workspace. */
export function ServerComments({ state }: { state: ConnectedState }) {
  const {
    account,
    members,
    doc,
    busy,
    comments,
    setComments,
    setError,
    replyTo,
    setReplyTo,
    space,
    csrf,
    run,
    commentBody,
    setCommentBody,
    uncertainComment: uncertain,
    setUncertainComment: setUncertain,
    discardComment,
  } = state;
  const commentInput = useRef<HTMLTextAreaElement>(null);
  if (!space || !doc || !account?.user) return null;
  return (
    <section className="space-y-3 border-t pt-4">
      <h3 className="font-semibold">코멘트</h3>
      <div className="max-h-[420px] overflow-y-auto overscroll-contain space-y-3">
        {doc.currentReason &&
          !comments.some(
            (c) => c.body === '반려 사유: ' + doc.currentReason,
          ) && (
            <p className="rounded-lg bg-orange-50 p-4 text-sm text-orange-900">
              반려 사유: {doc.currentReason}
            </p>
          )}
        {comments
          .filter((c) => !c.parentId)
          .map((c) => {
            const replies = comments.filter((r) => r.parentId === c.id);
            return (
              <article key={c.id} className="rounded-xl border p-4 text-sm">
                <strong>
                  {members.find((m) => m.id === c.authorId)?.name ?? '구성원'}
                </strong>
                <p className="my-3 whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {c.body}
                </p>
                {replies.map((reply) => (
                  <div
                    key={reply.id}
                    className="ml-4 mt-3 rounded-lg border-l-2 border-primary bg-muted p-4"
                  >
                    <strong>
                      {members.find((m) => m.id === reply.authorId)?.name ??
                        '작성자'}{' '}
                      · 답글
                    </strong>
                    <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">
                      {reply.body}
                    </p>
                  </div>
                ))}
                <div className="mt-3 flex justify-end">
                  {replies.length ? (
                    <small className="text-muted-foreground">
                      작성자 답글 완료
                    </small>
                  ) : doc.authorId === account.user!.id ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy || !!uncertain}
                      onClick={() => setReplyTo(c.id)}
                    >
                      답글
                    </Button>
                  ) : (
                    <small className="text-muted-foreground">
                      작성자만 답글을 남길 수 있어요
                    </small>
                  )}
                </div>
              </article>
            );
          })}
      </div>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (uncertain) return;
          const body = commentBody.trim();
          const parentId = replyTo || null;
          const previous = comments.map((c) => c.id);
          void run(async () => {
            try {
              const result = await submitComment(
                `/spaces/${space.id}/documents/${doc.id}/comments`,
                csrf!,
                body,
                parentId,
                (comment) => {
                  discardComment();
                  setComments((current) => [...current, comment]);
                },
              );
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
        }}
      >
        {uncertain && (
          <div role="alert" className="rounded-lg bg-amber-50 p-3 text-sm">
            등록 결과를 확인하지 못했어요. 중복 등록을 막기 위해 전송을 잠시
            막았습니다. 입력은 이 탭에 임시 보관됩니다. 새로고침이나 탭을 닫기
            전 내용을 복사해 주세요.
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const result = await api<{ items: typeof comments }>(
                    'document',
                    `/spaces/${space.id}/documents/${doc.id}/comments`,
                  );
                  setComments(result.items);
                  if (
                    result.items.some(
                      (c) =>
                        !uncertain.previous.includes(c.id) &&
                        c.authorId === account.user!.id &&
                        c.body === uncertain.body &&
                        c.parentId === uncertain.parentId,
                    )
                  ) {
                    discardComment();
                  } else {
                    setUncertain({
                      ...uncertain,
                      checks: uncertain.checks + 1,
                    });
                    setError(
                      '목록에서 일치하는 댓글을 찾지 못했어요. 다시 확인하거나 중복 가능성을 확인한 뒤 재시도할 수 있어요.',
                    );
                  }
                })
              }
            >
              등록 여부 확인
            </Button>
            {uncertain.checks > 0 && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if (
                    !window.confirm(
                      '이전 요청이 늦게 처리되면 중복 댓글이 생길 수 있어요. 미등록으로 보고 다시 작성할까요?',
                    )
                  )
                    return;
                  setUncertain(null);
                  setError(
                    '내용을 확인한 뒤 등록 버튼을 눌러 주세요. 이전 요청이 처리됐다면 중복될 수 있어요.',
                  );
                }}
              >
                미등록으로 보고 다시 시도
              </Button>
            )}
          </div>
        )}
        {replyTo && (
          <Button
            type="button"
            variant="ghost"
            disabled={busy || !!uncertain}
            onClick={() => setReplyTo('')}
          >
            답글 취소
          </Button>
        )}
        <textarea
          ref={commentInput}
          readOnly={
            !!uncertain || (doc.authorId === account.user.id && !replyTo)
          }
          disabled={busy}
          name="body"
          value={commentBody}
          onChange={(e) => setCommentBody(e.target.value)}
          required
          maxLength={8000}
          aria-label="코멘트"
          className={inputClass}
        />
        <Button
          disabled={
            busy ||
            !!uncertain ||
            (doc.authorId === account.user.id && !replyTo)
          }
        >
          {replyTo ? '답글 등록' : '코멘트 등록'}
        </Button>
        {commentBody && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={async () => {
                try {
                  if (!navigator.clipboard?.writeText)
                    throw new Error('Clipboard unavailable');
                  await navigator.clipboard.writeText(commentBody);
                  state.setNotice('코멘트 내용을 복사했어요.');
                } catch {
                  commentInput.current?.focus();
                  commentInput.current?.select();
                  state.setNotice(
                    '자동으로 복사하지 못했어요. 선택된 내용을 Ctrl+C 또는 ⌘C로 복사해 주세요.',
                  );
                }
              }}
            >
              내용 복사
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    '보관한 코멘트 입력을 버릴까요? 이미 서버에 등록된 댓글은 삭제되지 않아요.',
                  )
                )
                  discardComment();
              }}
            >
              입력 버리기
            </Button>
          </div>
        )}
        {doc.authorId === account.user.id && !replyTo && (
          <p className="text-xs text-muted-foreground">
            작성자는 기존 코멘트에 답글을 달 수 있어요.
          </p>
        )}
      </form>
    </section>
  );
}
