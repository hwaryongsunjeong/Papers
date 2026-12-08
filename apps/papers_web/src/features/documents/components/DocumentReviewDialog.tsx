'use client';
import { assistantClassNames } from '@/features/assistant/components/assistantStyles';

import { DocumentError } from './DocumentReadLayout';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  Button,
} from '@/components/ui';
import type { Doc } from '@/features/documents/utils/document';

export type ReviewDialogState = 'reject' | 'approve' | 'done' | null;
const chips = ['근거 데이터 보완', '수치 확인 필요', '형식 수정', '범위 조정'];
export function DocumentReviewDialog({
  state,
  doc,
  author,
  base,
  reason,
  setReason,
  error,
  onClose,
  onReject,
  onApprove,
  restoreFocus,
}: {
  state: ReviewDialogState;
  doc: Doc;
  author: string;
  base: string;
  reason: string;
  setReason: (value: string) => void;
  error: string;
  onClose: () => void;
  onReject: () => boolean;
  onApprove: () => boolean;
  restoreFocus: () => void;
}) {
  const completed = useRef<HTMLButtonElement>(null),
    textarea = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state === 'done') completed.current?.focus({ preventScroll: true });
  }, [state]);
  return (
    <Dialog open={Boolean(state)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        data-complete={state === 'done'}
        className={assistantClassNames(
          'max-h-[90dvh] overflow-auto p-7 border-0 rounded-[18px] gap-0 max-[681px]:py-6 max-[681px]:px-5 [&_[data-slot=dialog-title]]:text-[20px] [&_[data-slot=dialog-title]]:leading-7 [&_[data-slot=dialog-title]]:font-bold [&_[data-slot=dialog-title]]:[overflow-wrap:anywhere] [&_[data-slot=dialog-description]]:text-sm [&_[data-slot=dialog-description]]:leading-[23px] [&_[data-slot=dialog-description]]:text-muted-foreground [&_[data-slot=dialog-description]]:mt-2 [&_[data-slot=dialog-description]]:mb-3.5 [&_[data-slot=dialog-description]]:[overflow-wrap:anywhere] [&_textarea]:block [&_textarea]:w-full [&_textarea]:min-h-[142px] [&_textarea]:py-3 [&_textarea]:px-3.5 [&_textarea]:border [&_textarea]:border-border [&_textarea]:rounded-xl [&_textarea]:resize-y [&_textarea]:text-sm [&_textarea]:leading-6 [&_textarea:focus-visible]:outline-2 [&_textarea:focus-visible]:outline-primary [&_textarea:focus-visible]:outline-offset-2 ' +
            (state === 'done'
              ? 'p-8 text-center [&[data-complete=true]_[data-slot=dialog-description]]:mt-4 [&[data-complete=true]_[data-slot=dialog-description]]:mb-[18px] [&_[data-review-actions]>*]:flex-1 [&_[data-review-actions]>:last-child]:bg-foreground [&_[data-review-actions]>:last-child]:text-white max-[681px]:[&_[data-review-actions]]:flex-wrap sm:max-w-[480px]'
              : 'sm:max-w-[560px]'),
        )}
        showCloseButton={state !== 'done'}
        onPointerDownOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          requestAnimationFrame(() => {
            if (state === 'reject')
              textarea.current?.focus({ preventScroll: true });
            else completed.current?.focus({ preventScroll: true });
          });
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        {state === 'done' ? (
          <>
            <span
              className={
                'grid place-items-center size-14 rounded-full mx-auto mb-4 bg-(--pb-rejected-bg) text-destructive'
              }
            >
              <Check size={26} />
            </span>
            <DialogTitle>반려했어요</DialogTitle>
            <DialogDescription>
              문서를 반려 상태로 옮겼어요. 작성자가 사유를 확인할 수 있어요.
            </DialogDescription>
            <div
              className={
                'py-3.5 px-4 bg-muted rounded-xl text-left mb-4 [&_b]:block [&_b]:text-caption [&_b]:leading-4 [&_b]:text-muted-foreground [&_p]:text-sm [&_p]:leading-6 [&_p]:whitespace-pre-wrap [&_p]:[overflow-wrap:anywhere] [&_p]:mt-1 [&_p]:mb-0'
              }
            >
              <b>전달한 반려 사유</b>
              <p>{doc.reason}</p>
            </div>
            <div
              data-review-actions
              className={
                'flex justify-end gap-2 [&_button]:h-10 [&_button]:rounded-[10px] [&_button]:shadow-none [&_button]:text-sm [&_button]:py-0 [&_button]:px-4 [&_a]:h-10 [&_a]:rounded-[10px] [&_a]:shadow-none [&_a]:text-sm [&_a]:py-0 [&_a]:px-4'
              }
            >
              <Button ref={completed} variant="outline" onClick={onClose}>
                문서 보기
              </Button>
              <Button asChild>
                <Link href={base + '/board'}>보드로 가기</Link>
              </Button>
            </div>
          </>
        ) : state === 'approve' ? (
          <>
            <DialogTitle>문서를 확정할까요?</DialogTitle>
            <DialogDescription>
              ‘{doc.title || '제목 없음'}’ 문서를 확정 상태로 변경해요. {author}{' '}
              님이 검토 결과를 확인할 수 있어요.
            </DialogDescription>
            {error && <DocumentError role="alert">{error}</DocumentError>}
            <div
              data-review-actions
              className={
                'flex justify-end gap-2 [&_button]:h-10 [&_button]:rounded-[10px] [&_button]:shadow-none [&_button]:text-sm [&_button]:py-0 [&_button]:px-4 [&_a]:h-10 [&_a]:rounded-[10px] [&_a]:shadow-none [&_a]:text-sm [&_a]:py-0 [&_a]:px-4'
              }
            >
              <Button ref={completed} variant="outline" onClick={onClose}>
                취소
              </Button>
              <Button onClick={onApprove}>확정하기</Button>
            </div>
          </>
        ) : (
          <>
            <DialogTitle>문서를 반려할까요?</DialogTitle>
            <DialogDescription>
              ‘{doc.title || '제목 없음'}’ 문서에 반려 사유를 남겨 주세요.{' '}
              {author} 님이 문서를 고친 뒤 다시 검토를 요청할 수 있어요.
            </DialogDescription>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (reason.trim()) onReject();
              }}
            >
              <label
                htmlFor="document-rejection-reason"
                className={
                  'block text-sm leading-[18px] font-semibold mb-2 [&>span]:text-(--pb-improvement-fg)'
                }
              >
                반려 사유 <span>*</span>
              </label>
              <div
                className={
                  'flex flex-wrap gap-1.5 mb-2 [&_button]:text-caption [&_button]:leading-[18px] [&_button]:rounded-[100px] [&_button]:h-8 [&_button]:py-0 [&_button]:px-3 [&_button]:shadow-none [&_button[aria-pressed=true]]:border-destructive [&_button[aria-pressed=true]]:text-destructive [&_button[aria-pressed=true]]:bg-(--pb-rejected-bg) max-[681px]:[&_button]:px-2.5'
                }
              >
                {chips.map((chip) => {
                  const sentence = chip + '이 필요해요.';
                  const selected = reason.split('\n').includes(sentence);
                  const appended = [reason, sentence]
                    .filter(Boolean)
                    .join('\n');
                  return (
                    <Button
                      key={chip}
                      type="button"
                      variant="outline"
                      aria-pressed={selected}
                      disabled={!selected && appended.length > 500}
                      onClick={() => {
                        if (!selected && appended.length <= 500)
                          setReason(appended);
                        textarea.current?.focus();
                      }}
                    >
                      {chip}
                    </Button>
                  );
                })}
              </div>
              <textarea
                ref={textarea}
                id="document-rejection-reason"
                value={reason}
                maxLength={500}
                required
                aria-describedby="document-rejection-count"
                onChange={(event) => setReason(event.target.value)}
                placeholder="작성자가 수정할 수 있도록 구체적인 사유를 남겨 주세요."
              />
              <p
                id="document-rejection-count"
                className={
                  'text-caption text-(--pb-text-disabled) text-right mt-1.5 mb-4 leading-[18px]'
                }
              >
                {reason.length} / 500
              </p>
              {error && <DocumentError role="alert">{error}</DocumentError>}
              <div
                data-review-actions
                className={
                  'flex justify-end gap-2 [&_button]:h-10 [&_button]:rounded-[10px] [&_button]:shadow-none [&_button]:text-sm [&_button]:py-0 [&_button]:px-4 [&_a]:h-10 [&_a]:rounded-[10px] [&_a]:shadow-none [&_a]:text-sm [&_a]:py-0 [&_a]:px-4'
                }
              >
                <Button type="button" variant="outline" onClick={onClose}>
                  취소
                </Button>
                <Button
                  type="submit"
                  className={'bg-destructive text-white hover:bg-[#974415]'}
                  disabled={!reason.trim()}
                >
                  반려하기
                </Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
