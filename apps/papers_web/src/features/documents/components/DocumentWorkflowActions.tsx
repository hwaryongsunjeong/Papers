'use client';
import { useRef, useState } from 'react';
import {
  rejectDocumentRequestSchema,
  type DocumentDetail,
} from '@papers/schemas';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { V2ApiError } from '@/lib/api/v2-client';
import { transitionDocumentV2 } from '../api/documents-v2';
const labels = {
  request_review: '검토 요청',
  approve: '승인',
  reject: '반려',
} as const;
type Action = keyof typeof labels;
export function DocumentWorkflowActions({
  document,
  onChanged,
  reload,
}: {
  document: DocumentDetail;
  onChanged: (doc: DocumentDetail) => void;
  reload: () => Promise<unknown>;
}) {
  const session = useAuthenticatedIdentity()!;
  const [selection, setSelection] = useState<{
    action: Action;
    version: number;
  } | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const pending = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const report = (message: string) => {
    setError(message);
    requestAnimationFrame(() => errorRef.current?.focus());
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {document.actions.map((action) => (
        <Button
          key={action}
          variant={action === 'reject' ? 'outline' : 'default'}
          onClick={() => {
            setSelection({ action, version: document.version });
            setError('');
            setConflict(false);
            setMessage('');
          }}
        >
          {labels[action]}
        </Button>
      ))}
      <span role="status" className="text-sm text-muted-foreground">
        {message}
      </span>
      <Dialog
        open={!!selection}
        onOpenChange={(open) => {
          if (!open && !pending.current) setSelection(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selection ? labels[selection.action] : ''}
            </DialogTitle>
            <DialogDescription>
              {selection?.action === 'request_review'
                ? '저장된 문서를 검토 상태로 전환합니다. 검토 중에는 내용을 수정할 수 없어요.'
                : selection?.action === 'approve'
                  ? '이 문서를 확정합니다. 확정 후에는 내용을 수정할 수 없어요.'
                  : document.kind !== 'general'
                    ? '반려 사유를 남겨 주세요. 자동 보고서는 수정할 수 없어 새로 생성해야 합니다.'
                    : '보완할 내용을 남겨 주세요. 반려된 문서는 수정 후 다시 검토를 요청할 수 있어요.'}
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!selection || pending.current || conflict) return;
              if (selection.action === 'reject') {
                const parsed = rejectDocumentRequestSchema.safeParse({
                  version: selection.version,
                  reason,
                });
                if (!parsed.success) {
                  setError(parsed.error.issues[0].message);
                  field.current?.focus();
                  return;
                }
              }
              pending.current = true;
              setBusy(true);
              setError('');
              try {
                const updated = await transitionDocumentV2(
                  document.id,
                  selection.action,
                  {
                    version: selection.version,
                    ...(selection.action === 'reject' ? { reason } : {}),
                  },
                  session,
                );
                onChanged(updated);
                setMessage(labels[selection.action] + ' 완료');
                setSelection(null);
                setReason('');
              } catch (error) {
                report(
                  error instanceof Error
                    ? error.message
                    : '상태를 변경하지 못했어요.',
                );
                if (
                  error instanceof V2ApiError &&
                  ['VERSION_CONFLICT', 'INVALID_TRANSITION'].includes(
                    error.code,
                  )
                )
                  setConflict(true);
              } finally {
                pending.current = false;
                setBusy(false);
              }
            }}
          >
            {selection?.action === 'reject' && (
              <label className="grid gap-2 text-sm">
                반려 사유
                <textarea
                  ref={field}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={2000}
                  rows={5}
                  disabled={busy}
                  aria-invalid={!!error}
                  aria-describedby={error ? 'workflow-error' : undefined}
                  className="w-full resize-y rounded-xl border border-input bg-background p-3 focus-visible:outline-2 focus-visible:outline-ring"
                />
                <span className="text-xs text-muted-foreground">
                  {reason.length} / 2000자
                </span>
              </label>
            )}
            {error && (
              <p
                id="workflow-error"
                ref={errorRef}
                tabIndex={-1}
                role="alert"
                className="text-sm text-destructive"
              >
                {error}
              </p>
            )}
            {conflict && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={async () => {
                  if (pending.current) return;
                  pending.current = true;
                  setBusy(true);
                  try {
                    await reload();
                    setSelection(null);
                  } finally {
                    pending.current = false;
                    setBusy(false);
                  }
                }}
              >
                최신 상태 확인
              </Button>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setSelection(null)}
              >
                취소
              </Button>
              <Button type="submit" disabled={busy || conflict}>
                {busy ? '처리 중…' : selection ? labels[selection.action] : ''}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
