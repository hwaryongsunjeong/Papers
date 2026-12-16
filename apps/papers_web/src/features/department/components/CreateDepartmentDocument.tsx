'use client';
import { useQuery } from '@tanstack/react-query';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { libraryKey, listLibrary } from '@/features/catalog/api/library-v2';
import { usePreviewIdentity } from '../hooks/usePreviewIdentity';
import { templatesForDepartment } from '@/features/catalog/utils/educationSeed';
import { templateDocument } from '@/features/editor/utils/editorContent';
import { useRef, useState } from 'react';
import {
  FormSelect,
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Input,
} from '@/components/ui';
import { draftSchema } from '../schemas/board';
export function CreateDepartmentDocument({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void | Promise<void>;
  onCreate: (
    title: string,
    body: string,
    templateId?: string,
  ) => void | Promise<void>;
}) {
  const { identity } = usePreviewIdentity();
  const session = useAuthenticatedIdentity();
  const templates = useQuery({
    queryKey: [...libraryKey, session?.user.id, 'create'],
    enabled: !!session && open,
    queryFn: ({ signal }) => listLibrary('item_type=template', signal),
  });
  const [templateId, setTemplateId] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value && !pending.current) onClose();
      }}
    >
      <DialogContent className="rounded-xl">
        <DialogHeader>
          <DialogTitle>새 문서 만들기</DialogTitle>
          <DialogDescription>
            빈 문서 또는 공통·내 부서 양식으로 문서를 만드세요.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={async (event) => {
            event.preventDefault();
            const result = draftSchema.safeParse({ title, body: '' });
            if (!result.success) {
              setError(result.error.issues[0].message);
              return;
            }
            if (pending.current) return;
            pending.current = true;
            setBusy(true);
            setError('');
            try {
              await onCreate(
                result.data.title,
                templateId && !session ? templateDocument(templateId).body : '',
                templateId || undefined,
              );
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : '문서를 만들지 못했어요.',
              );
            } finally {
              pending.current = false;
              setBusy(false);
            }
          }}
        >
          <label className="grid gap-2 text-sm">
            문서 제목
            <Input
              disabled={busy}
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              aria-invalid={!!error}
            />
          </label>
          <label className="grid gap-2 text-sm">
            양식
            <FormSelect
              disabled={busy}
              className="rounded-xl border border-input bg-background p-3"
              value={templateId}
              onValueChange={(value) => setTemplateId(value)}
            >
              <option value="">빈 문서</option>
              {(session
                ? (templates.data?.items ?? [])
                : templatesForDepartment(identity.department ?? 'service')
              ).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.scope} · {t.name}
                </option>
              ))}
            </FormSelect>
          </label>
          {session && templates.isPending && (
            <p role="status">양식을 불러오는 중…</p>
          )}
          {session && templates.isError && (
            <p role="alert">
              {templates.error.message}
              <Button type="button" onClick={() => void templates.refetch()}>
                양식 다시 불러오기
              </Button>
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onClose}
            >
              취소
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? '만드는 중…' : '문서 만들기'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
