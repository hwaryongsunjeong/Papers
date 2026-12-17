'use client';
import { useEffect, useRef } from 'react';
import { Copy } from 'lucide-react';
import {
  FormSelect,
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { employeeSchema } from '../hooks/useEmployeeDirectory';
import type { EmployeeDialogsState } from '../hooks/useEmployeeDialogs';
const selectClass =
  'h-11 rounded-xl border border-input bg-background px-3 text-sm';
function FormError({ message }: { message: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [message]);
  return (
    <p
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="mt-3 text-xs leading-relaxed text-destructive"
    >
      {message}
    </p>
  );
}
export function EmployeeDialogs({
  directory,
  creating,
  setCreating,
  reset,
  setReset,
  result,
  setResult,
  error,
  setError,
  copied,
  setCopied,
  busy,
  submit,
}: EmployeeDialogsState) {
  return (
    <>
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent aria-describedby={undefined} className="p-7 sm:max-w-md">
          <DialogHeader className="mb-3">
            <DialogTitle className="text-center text-2xl font-bold">
              직원 계정 생성
            </DialogTitle>
          </DialogHeader>
          <form
            className="flex flex-col"
            aria-busy={busy}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const parsed = employeeSchema.safeParse({
                id: crypto.randomUUID(),
                name: data.get('name'),
                loginId: data.get('loginId'),
                role: data.get('role'),
                department: data.get('department'),
                active: true,
              });
              if (!parsed.success) {
                setError('이름과 이메일 주소를 확인해 주세요.');
                return;
              }
              void submit(parsed.data, 'create');
            }}
          >
            <fieldset
              disabled={busy}
              className="m-0 min-w-0 space-y-4 border-0 p-0"
            >
              <label className="grid gap-2 text-sm">
                이름
                <Input name="name" required maxLength={40} autoComplete="off" />
              </label>
              <label className="grid gap-2 text-sm">
                로그인 이메일
                <Input
                  name="loginId"
                  type="email"
                  placeholder="name@company.com"
                  required
                  maxLength={80}
                  autoComplete="off"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-2 text-sm">
                  역할
                  <FormSelect name="role" className={selectClass}>
                    <option value="STAFF">직원</option>
                    <option value="LEAD">팀장</option>
                  </FormSelect>
                </label>
                <label className="grid gap-2 text-sm">
                  부서
                  <FormSelect name="department" className={selectClass}>
                    <option value="service">서비스팀</option>
                    <option value="lab">LAB팀</option>
                  </FormSelect>
                </label>
              </div>
            </fieldset>
            {error && <FormError message={error} />}
            <div className="mt-6 flex justify-end gap-2">
              <Button
                type="button"
                className="w-24"
                disabled={busy}
                variant="outline"
                onClick={() => setCreating(false)}
              >
                닫기
              </Button>
              <Button type="submit" className="w-24" disabled={busy}>
                {busy ? '생성 중…' : '계정 생성'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!reset}
        onOpenChange={(open) => {
          if (!open) setReset(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reset?.name}님의 비밀번호를 초기화할까요?
            </DialogTitle>
            <DialogDescription>
              {directory.authenticated
                ? '기존 로그인 세션이 모두 종료되고 다음 로그인에서 비밀번호 변경을 요청합니다.'
                : '미리보기입니다. 실제 계정의 비밀번호는 변경하지 않습니다.'}
            </DialogDescription>
          </DialogHeader>
          {error && <FormError message={error} />}
          <div className="flex justify-end gap-2">
            <Button
              disabled={busy}
              variant="outline"
              onClick={() => setReset(null)}
            >
              취소
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                if (reset) void submit(reset, 'reset');
              }}
            >
              {busy ? '초기화 중…' : '초기화'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!result}
        onOpenChange={(open) => {
          if (!open) setResult(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{result?.name}님의 임시 비밀번호</DialogTitle>
            <DialogDescription>
              {result?.password === null
                ? '이미 처리된 요청입니다. 임시 비밀번호는 다시 표시할 수 없습니다. 목록에서 비밀번호 초기화를 새로 요청해 주세요.'
                : directory.authenticated
                  ? '이 창을 닫으면 다시 표시할 수 없습니다. 직원에게 안전하게 전달해 주세요. 첫 로그인에서 비밀번호를 변경해야 합니다.'
                  : '시연용 비밀번호입니다. 실제 로그인에는 사용할 수 없습니다.'}
            </DialogDescription>
          </DialogHeader>
          {result?.password && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-muted p-4">
              <code className="break-all text-lg">{result?.password}</code>
              <Button
                variant="ghost"
                size="icon"
                aria-label="임시 비밀번호 복사"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(result?.password ?? '');
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
              >
                <Copy size={16} />
              </Button>
            </div>
          )}
          {copied && (
            <p role="status" className="text-sm text-muted-foreground">
              복사했어요.
            </p>
          )}
          <Button onClick={() => setResult(null)}>확인했어요</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
