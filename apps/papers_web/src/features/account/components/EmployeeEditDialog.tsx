'use client';
import { useEffect, useRef, useState } from 'react';
import { updateUserRequestSchema } from '@papers/schemas';
import {
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { IdentityApiError } from '@/features/auth/api/identity-v2';
import type {
  Employee,
  useEmployeeDirectory,
} from '../hooks/useEmployeeDirectory';

export function EmployeeEditDialog({
  employee,
  directory,
}: {
  employee: Employee;
  directory: ReturnType<typeof useEmployeeDirectory>;
}) {
  const [editing, setEditing] = useState<Employee | null>(null);
  const [active, setActive] = useState(employee.active);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const pending = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  const open = (active: boolean) => {
    setEditing(employee);
    setActive(active);
    setError('');
    setConflict(false);
  };
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="rounded-full text-xs"
        onClick={() => open(employee.active)}
      >
        계정 수정
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="rounded-full text-xs"
        onClick={() => open(!employee.active)}
      >
        {employee.active ? '비활성화' : '다시 활성화'}
      </Button>
      <Dialog
        open={!!editing}
        onOpenChange={(value) => {
          if (!value && !pending.current) setEditing(null);
        }}
      >
        <DialogContent className="p-7 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>직원 계정 수정</DialogTitle>
            <DialogDescription>
              {editing?.loginId}의 이름과 활성 상태를 변경합니다.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form
              className="space-y-4"
              aria-busy={busy}
              onSubmit={async (event) => {
                event.preventDefault();
                if (pending.current || conflict) return;
                const input = updateUserRequestSchema.safeParse({
                  name: new FormData(event.currentTarget).get('name'),
                  is_active: active,
                  version: editing.version,
                });
                if (!input.success) {
                  setError('이름을 1~40자로 입력해 주세요.');
                  return;
                }
                pending.current = true;
                setBusy(true);
                setError('');
                try {
                  await directory.update(editing, {
                    name: input.data.name,
                    is_active: input.data.is_active,
                  });
                  setEditing(null);
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : '저장하지 못했어요.',
                  );
                  if (
                    error instanceof IdentityApiError &&
                    error.code === 'VERSION_CONFLICT'
                  )
                    setConflict(true);
                } finally {
                  pending.current = false;
                  setBusy(false);
                }
              }}
            >
              <fieldset
                disabled={busy || conflict}
                className="m-0 min-w-0 space-y-4 border-0 p-0"
              >
                <label className="grid gap-2 text-sm">
                  이름
                  <Input
                    name="name"
                    required
                    maxLength={40}
                    defaultValue={editing.name}
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(event) => setActive(event.target.checked)}
                  />
                  계정 활성화
                </label>
                {!active && (
                  <p className="text-sm text-destructive">
                    비활성화하면 모든 세션이 종료되고 30일 후 계정이 자동
                    삭제됩니다. 기한 전에 다시 활성화하면 삭제가 취소됩니다.
                    이름을 수정해도 삭제 기한은 연장되지 않습니다.
                  </p>
                )}
              </fieldset>
              {error && (
                <p
                  ref={errorRef}
                  tabIndex={-1}
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setEditing(null)}
                >
                  {conflict ? '닫고 목록 확인' : '취소'}
                </Button>
                <Button type="submit" disabled={busy || conflict}>
                  {busy ? '저장 중…' : !active ? '비활성화 저장' : '저장'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
