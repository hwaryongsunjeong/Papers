'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { Doc } from '@/features/documents/model/useDocument';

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
        className={
          'docReviewDialog ' +
          (state === 'done'
            ? 'docReviewDone sm:max-w-[480px]'
            : 'sm:max-w-[560px]')
        }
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
            <span className="docReviewDoneMark">
              <Check size={26} />
            </span>
            <DialogTitle>반려했어요</DialogTitle>
            <DialogDescription>
              문서를 반려 상태로 옮겼어요. 작성자가 사유를 확인할 수 있어요.
            </DialogDescription>
            <div className="docDeliveredReason">
              <b>전달한 반려 사유</b>
              <p>{doc.reason}</p>
            </div>
            <div className="docReviewActions">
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
            {error && (
              <p role="alert" className="docViewError">
                {error}
              </p>
            )}
            <div className="docReviewActions">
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
                className="docReasonLabel"
              >
                반려 사유 <span>*</span>
              </label>
              <div className="docReasonChips">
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
              <p id="document-rejection-count" className="docReasonCount">
                {reason.length} / 500
              </p>
              {error && (
                <p role="alert" className="docViewError">
                  {error}
                </p>
              )}
              <div className="docReviewActions">
                <Button type="button" variant="outline" onClick={onClose}>
                  취소
                </Button>
                <Button
                  type="submit"
                  className="docRejectSubmit"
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
