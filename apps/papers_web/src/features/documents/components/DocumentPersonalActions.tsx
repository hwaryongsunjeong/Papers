'use client';
import { homeKey } from '@/features/home/api/home-v2';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import type { DocumentDetail } from '@papers/schemas';
import { Star, Trash2 } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  deleteDocumentV2,
  setDocumentStarV2,
  documentDetailKey,
  documentListKey,
} from '../api/documents-v2';
import { notificationKey } from '../api/feeds-v2';
export function DocumentPersonalActions({
  document: doc,
}: {
  document: DocumentDetail;
}) {
  const session = useAuthenticatedIdentity()!;
  const client = useQueryClient();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const deletable =
    session.user.role !== 'ADMIN' &&
    doc.author.id === session.user.id &&
    doc.kind === 'general' &&
    doc.status === 'draft';
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        aria-pressed={doc.starred}
        disabled={busy}
        onClick={async () => {
          if (pending.current) return;
          pending.current = true;
          setBusy(true);
          setError('');
          setMessage('');
          const next = !doc.starred;
          try {
            await setDocumentStarV2(doc.id, next, session);
            client.setQueryData<DocumentDetail>(
              documentDetailKey(doc.id),
              (current) => (current ? { ...current, starred: next } : current),
            );
            void client.invalidateQueries({ queryKey: documentListKey });
            void client.invalidateQueries({ queryKey: homeKey });
            void client.invalidateQueries({
              queryKey: documentDetailKey(doc.id),
            });
            setMessage(
              next ? '즐겨찾기에 추가했어요.' : '즐겨찾기를 해제했어요.',
            );
          } catch (error) {
            setError(
              error instanceof Error
                ? error.message
                : '즐겨찾기를 변경하지 못했어요.',
            );
          } finally {
            pending.current = false;
            setBusy(false);
          }
        }}
      >
        <Star
          size={16}
          fill={doc.starred ? 'currentColor' : 'none'}
          aria-hidden
        />
        {doc.starred ? '즐겨찾기 해제' : '즐겨찾기'}
      </Button>
      {deletable && (
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            setConfirm(true);
            setError('');
          }}
        >
          <Trash2 size={16} aria-hidden />
          문서 삭제
        </Button>
      )}
      <span role="status" className="text-sm text-muted-foreground">
        {message}
      </span>
      {error && !confirm && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Dialog
        open={confirm}
        onOpenChange={(open) => {
          if (!pending.current) setConfirm(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>문서를 삭제할까요?</DialogTitle>
            <DialogDescription>
              ‘{doc.title}’ 문서가 목록에서 사라집니다. 삭제 후에는 문서와
              댓글·알림을 열 수 없어요.
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              취소
            </Button>
            <Button
              disabled={busy}
              onClick={async () => {
                if (pending.current) return;
                pending.current = true;
                setBusy(true);
                setError('');
                try {
                  await deleteDocumentV2(doc.id, session);
                  setConfirm(false);
                  router.replace(
                    '/departments/' + doc.department_key + '/board',
                  );
                  client.removeQueries({ queryKey: documentDetailKey(doc.id) });
                  client.removeQueries({
                    queryKey: ['private', 'document-feed', 'v2', doc.id],
                  });
                  void client.invalidateQueries({ queryKey: documentListKey });
                  void client.invalidateQueries({ queryKey: homeKey });
                  void client.invalidateQueries({ queryKey: notificationKey });
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : '문서를 삭제하지 못했어요.',
                  );
                } finally {
                  pending.current = false;
                  setBusy(false);
                }
              }}
            >
              {busy ? '삭제 중…' : '삭제'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
