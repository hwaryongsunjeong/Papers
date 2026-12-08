'use client';
import { useState } from 'react';
import {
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
  onCreate: (title: string, body: string) => void;
}) {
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
            제목을 정하고 빈 문서를 만들어 보세요.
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
            onCreate(result.data.title, result.data.body);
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
