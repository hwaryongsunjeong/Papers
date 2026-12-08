'use client';
import {
  FormSelect,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { usePreviewMove } from '../hooks/usePreviewMove';
import type { Move } from '../utils/board';

export function PreviewMoveDialog({
  space,
  move,
  close,
}: {
  space: string;
  move: Move;
  close: () => void;
}) {
  const {
    doc,
    reviewers,
    reason,
    setReason,
    reviewer,
    setReviewer,
    error,
    review,
    reject,
    validReviewer,
    submit,
  } = usePreviewMove(space, move, close);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto [overflow-wrap:anywhere]"
        onPointerDownOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const card = document.querySelector(
            '[data-doc-id="' + CSS.escape(move.id) + '"]',
          );
          (
            card?.querySelector<HTMLElement>('button') ??
            card?.querySelector<HTMLElement>('a')
          )?.focus();
        }}
      >
        <DialogTitle>{review ? '검토 요청' : move.target}</DialogTitle>
        <DialogDescription>{doc.title.trim() || '제목 없음'}</DialogDescription>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {review && (
            <label className="grid gap-2">
              리뷰어
              <FormSelect
                required
                value={reviewer}
                onValueChange={(value) => setReviewer(value)}
                className="h-11 rounded-xl border border-solid border-border px-3"
              >
                <option value="">팀장을 선택해 주세요</option>
                {reviewer &&
                  !reviewers.some((member) => member.name === reviewer) && (
                    <option value={reviewer} disabled>
                      {reviewer} (현재 선택 불가)
                    </option>
                  )}
                {reviewers.map((member) => (
                  <option key={member.name} value={member.name}>
                    {member.name}
                  </option>
                ))}
              </FormSelect>
            </label>
          )}
          {reject && (
            <label className="grid gap-2">
              반려 사유
              <textarea
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="min-h-24 rounded-xl border border-solid border-border p-3"
              />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={close}>
              취소
            </Button>
            <Button
              type="submit"
              disabled={
                (review && !validReviewer) || (reject && !reason.trim())
              }
            >
              {review ? '검토 요청' : move.target}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
