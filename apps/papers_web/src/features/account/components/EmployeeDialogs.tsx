'use client';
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
  finish,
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
            className="space-y-4"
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
              if (
                directory.employees.some(
                  (item) =>
                    item.loginId.toLowerCase() ===
                    parsed.data.loginId.toLowerCase(),
                )
              ) {
                setError('이미 사용 중인 아이디예요.');
                return;
              }
              if (!directory.save([...directory.employees, parsed.data])) {
                setError('저장하지 못했어요. 다시 시도해 주세요.');
                return;
              }
              setCreating(false);
              finish(parsed.data.name);
            }}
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
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreating(false)}
              >
                닫기
              </Button>
              <Button type="submit">계정 생성</Button>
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
              실제 연동 시 기존 로그인 세션이 종료되고 다음 로그인에서 비밀번호
              변경을 요청합니다.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReset(null)}>
              취소
            </Button>
            <Button
              onClick={() => {
                if (reset && directory.allowed) {
                  finish(reset.name);
                  setReset(null);
                }
              }}
            >
              초기화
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
              시연용 비밀번호입니다. 이 창을 닫으면 다시 표시하지 않으며
              저장하지 않습니다.
            </DialogDescription>
          </DialogHeader>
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
