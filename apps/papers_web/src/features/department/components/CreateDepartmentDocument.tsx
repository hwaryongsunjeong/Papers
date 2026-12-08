'use client';
import { usePreviewIdentity } from '../hooks/usePreviewIdentity';
import { templatesForDepartment } from '@/features/catalog/utils/educationSeed';
import { templateDocument } from '@/features/editor/utils/editorContent';
import { useState } from 'react';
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
  onClose: () => void;
  onCreate: (title: string, body: string, templateId?: string) => void;
}) {
  const { identity } = usePreviewIdentity();
  const [templateId, setTemplateId] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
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
          onSubmit={(event) => {
            event.preventDefault();
            const result = draftSchema.safeParse({ title, body: '' });
            if (!result.success) {
              setError(result.error.issues[0].message);
              return;
            }
            onCreate(
              result.data.title,
              templateId ? templateDocument(templateId).body : '',
              templateId || undefined,
            );
          }}
        >
          <label className="grid gap-2 text-sm">
            문서 제목
            <Input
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
              className="rounded-xl border border-input bg-background p-3"
              value={templateId}
              onValueChange={(value) => setTemplateId(value)}
            >
              <option value="">빈 문서</option>
              {templatesForDepartment(identity.department ?? 'service').map(
                (t) => (
                  <option key={t.id} value={t.id}>
                    {t.scope} · {t.name}
                  </option>
                ),
              )}
            </FormSelect>
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              취소
            </Button>
            <Button type="submit">문서 만들기</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
