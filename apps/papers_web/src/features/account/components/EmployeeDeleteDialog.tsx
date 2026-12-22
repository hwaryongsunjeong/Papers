'use client';
import { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import type {
  Employee,
  useEmployeeDirectory,
} from '../hooks/useEmployeeDirectory';

export function EmployeeDeleteDialog({
  employee,
  directory,
}: {
  employee: Employee;
  directory: ReturnType<typeof useEmployeeDirectory>;
}) {
  const [target, setTarget] = useState<Employee | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const matches =
    target && email.trim().toLowerCase() === target.loginId.toLowerCase();
  const changed = target && employee.version !== target.version;
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="rounded-full text-xs text-destructive"
        onClick={() => {
          setTarget(employee);
          setEmail('');
          setError('');
        }}
      >
        <Trash2 aria-hidden size={14} />
        계정 삭제
      </Button>
      <Dialog
        open={!!target}
        onOpenChange={(open) => {
          if (!open && !pending.current) setTarget(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>계정을 지금 삭제할까요?</DialogTitle>
            <DialogDescription>
              자동 삭제 예정일 전에 즉시 삭제합니다. 삭제한 계정은 복구할 수
              없습니다.
            </DialogDescription>
          </DialogHeader>
          {target && (
            <div className="grid gap-5 text-sm">
              <div className="grid gap-1 rounded-lg bg-muted px-4 py-3 [overflow-wrap:anywhere]">
                <strong>{target.name}</strong>
                <span className="text-muted-foreground">{target.loginId}</span>
              </div>
              <div className="grid gap-2 leading-relaxed">
                <span>
                  로그인 이메일, 비밀번호, 프로필과 알림 설정을 삭제합니다. 같은
                  이메일로 새 계정을 만들어도 이전 계정의 권한은 이어지지
                  않습니다.
                </span>
                <span>
                  기존 문서와 댓글, 승인 이력은 유지되며 이름은 동기화 후
                  ‘퇴사한 사용자’로 표시됩니다.
                </span>
              </div>
              <label className="grid gap-2 font-medium">
                확인을 위해 위 이메일을 입력해 주세요.
                <Input
                  type="email"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={busy || !!changed}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="삭제할 계정의 이메일"
                />
              </label>
              {(changed || error) && (
                <span role="alert" className="text-destructive">
                  {changed
                    ? '계정 정보가 변경됐습니다. 창을 닫고 다시 확인해 주세요.'
                    : error}
                </span>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => setTarget(null)}
                >
                  취소
                </Button>
                <Button
                  variant="destructive"
                  disabled={busy || !matches || !!changed}
                  onClick={async () => {
                    if (pending.current || !matches || changed) return;
                    pending.current = true;
                    setBusy(true);
                    setError('');
                    try {
                      await directory.remove(target, email);
                      setTarget(null);
                    } catch (cause) {
                      setError(
                        cause instanceof Error
                          ? cause.message
                          : '삭제하지 못했습니다. 다시 시도해 주세요.',
                      );
                    } finally {
                      pending.current = false;
                      setBusy(false);
                    }
                  }}
                >
                  {busy ? '삭제 중…' : '영구 삭제'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
