'use client';
import { managementClassNames } from '@/components/common/ManagementStyles';

import { WorkspaceField } from '@/features/workspace/components/WorkspacePrimitives';

import { useServerMove } from '../hooks/useServerMove';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { FormSelect, Button } from '@/components/ui';
export function ServerMoveDialog({
  id,
  target,
  close,
}: {
  id: string;
  target: string;
  close: () => void;
}) {
  const {
    doc,
    reviewer,
    setReviewer,
    reason,
    setReason,
    busy,
    error,
    reviewers,
    submit,
  } = useServerMove(id, target, close);
  const review = target === '검토대기';
  if (!doc)
    return (
      <WorkspaceDialog
        open
        title="문서를 확인할 수 없어요"
        onOpenChange={close}
      >
        <p role="alert">문서가 삭제됐거나 접근 권한이 변경됐어요.</p>
        <Button onClick={close}>닫기</Button>
      </WorkspaceDialog>
    );
  return (
    <WorkspaceDialog
      open
      title={review ? '검토 요청' : target}
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <p className={'break-words'}>{doc.title || '제목 없음'}</p>
      <form
        className={'grid gap-4'}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {review && (
          <WorkspaceField>
            <label className={managementClassNames('field')}>
              리뷰어
              <FormSelect
                required
                disabled={busy}
                value={reviewer}
                onValueChange={(value) => setReviewer(value)}
              >
                <option value="">팀장을 선택해 주세요</option>
                {reviewers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </FormSelect>
            </label>
          </WorkspaceField>
        )}
        {target === '반려' && (
          <WorkspaceField>
            <label className={managementClassNames('field')}>
              반려 사유
              <textarea
                required
                maxLength={4000}
                disabled={busy}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          </WorkspaceField>
        )}
        {error && <p role="alert">{error}</p>}
        <div className={'flex justify-end gap-2'}>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={close}
          >
            취소
          </Button>
          <Button disabled={busy}>{busy ? '처리 중…' : target}</Button>
        </div>
      </form>
    </WorkspaceDialog>
  );
}
