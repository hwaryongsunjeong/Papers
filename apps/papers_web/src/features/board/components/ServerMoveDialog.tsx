'use client';
import { useState } from 'react';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import { api, type ServerDocument } from '@/lib/api/client';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button } from '@/components/ui/button';
export function ServerMoveDialog({
  id,
  target,
  close,
}: {
  id: string;
  target: string;
  close: () => void;
}) {
  const product = useProduct()!;
  const doc = product.space?.docs.find((doc) => doc.id === id);
  const [expectedVersion, setExpectedVersion] = useState(doc?.version);
  const [reviewer, setReviewer] = useState(doc?.reviewerId ?? '');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
      <p className="break-words">{doc.title || '제목 없음'}</p>
      <form
        className="grid gap-4"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          setError('');
          let reviewerSaved = false;
          try {
            const path = `/spaces/${product.space!.id}/documents/${id}`;
            // Read the current version before a two-step reviewer update/transition.
            // A conflict is never retried automatically or overwritten.
            let current = await api<ServerDocument>('document', path);
            if (current.version !== expectedVersion)
              throw new Error(
                '다른 변경이 저장됐어요. 보드를 새로고침한 뒤 다시 확인해 주세요.',
              );
            if (review && reviewer !== current.reviewerId) {
              current = await api<ServerDocument>('document', path, {
                method: 'PATCH',
                csrf: product.account.csrfToken,
                body: { version: current.version, reviewerId: reviewer },
              });
              reviewerSaved = true;
            }
            setExpectedVersion(current.version);
            await api(
              'document',
              path +
                '/' +
                (review
                  ? 'review-request'
                  : target === '확정'
                    ? 'approve'
                    : 'reject'),
              {
                method: 'POST',
                csrf: product.account.csrfToken,
                body: {
                  version: current.version,
                  ...(target === '반려' ? { reason } : {}),
                },
              },
            );
            await product.refresh();
            close();
          } catch (error) {
            setError(
              (reviewerSaved
                ? '리뷰어 변경은 저장됐지만 상태 변경은 확인하지 못했어요. '
                : '') +
                (error instanceof Error
                  ? error.message
                  : '상태를 변경하지 못했어요.'),
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {review && (
          <label className="field">
            리뷰어
            <select
              required
              disabled={busy}
              value={reviewer}
              onChange={(e) => setReviewer(e.target.value)}
            >
              <option value="">팀장을 선택해 주세요</option>
              {product.members
                .filter(
                  (m) =>
                    m.role === 'leader' &&
                    m.status === 'active' &&
                    m.id !== doc.authorId,
                )
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        {target === '반려' && (
          <label className="field">
            반려 사유
            <textarea
              required
              maxLength={4000}
              disabled={busy}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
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
