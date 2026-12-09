'use client';
import { PageTitle } from '@/components/common/PageTitle';

import { useState } from 'react';
import { Search, Plus, Copy, Users } from 'lucide-react';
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
import { UserAvatar } from '@/components/common/UserAvatar';
import {
  useEmployeeDirectory,
  employeeSchema,
  type Employee,
} from '../hooks/useEmployeeDirectory';
const selectClass =
  'h-11 rounded-xl border border-input bg-background px-3 text-sm';
export function EmployeeDirectory() {
  const directory = useEmployeeDirectory();
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('all');
  const [creating, setCreating] = useState(false);
  const [reset, setReset] = useState<Employee | null>(null);
  const [result, setResult] = useState<{
    name: string;
    password: string;
  } | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const finish = (name: string) => {
    const bytes = crypto.getRandomValues(new Uint32Array(2));
    setResult({
      name,
      password: `Pv!${bytes[0].toString(36)}${bytes[1].toString(36)}9a`,
    });
    setCopied(false);
  };
  if (!directory.allowed)
    return (
      <section className="p-8">
        <PageTitle className="text-3xl font-bold">직원 관리</PageTitle>
        <p className="mt-3 text-sm text-muted-foreground">
          대표만 직원 계정을 관리할 수 있어요.
        </p>
      </section>
    );
  const filtered = directory.employees.filter(
    (e) =>
      (department === 'all' || e.department === department) &&
      `${e.name} ${e.loginId}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section
      data-workspace
      className="flex w-full max-w-[1200px] self-center flex-col gap-5"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <PageTitle className="m-0 pt-1 text-3xl font-bold">
            직원 관리
          </PageTitle>
          <p className="pt-2 text-sm text-muted-foreground">
            함께 일하는 구성원의 계정과 소속을 관리하세요.
          </p>
        </div>
        <Button
          onClick={() => {
            setError('');
            setCreating(true);
          }}
        >
          <Plus size={16} />
          계정 생성
        </Button>
      </header>
      <div className="rounded-xl bg-muted/60 px-4 py-3 text-xs leading-5 text-muted-foreground">
        화면 프리뷰 · 여기서 만든 계정과 임시 비밀번호로 실제 로그인할 수는
        없어요. 실제 계정 발급·초기화·접근 차단은 서버 연동 후 적용됩니다.
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: '전체 구성원', count: directory.employees.length },
          {
            label: '서비스팀',
            count: directory.employees.filter((e) => e.department === 'service')
              .length,
          },
          {
            label: 'LAB팀',
            count: directory.employees.filter((e) => e.department === 'lab')
              .length,
          },
        ].map((item) => (
          <div key={item.label} className="rounded-xl bg-muted/40 p-5">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <strong className="mt-2 block text-2xl font-semibold tabular-nums">
              {item.count}
              <span className="ml-1 text-xs font-normal text-muted-foreground">
                명
              </span>
            </strong>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="flex h-11 w-full items-center gap-2 rounded-xl bg-muted/70 px-3 sm:w-80">
          <Search size={16} />
          <Input
            aria-label="직원 검색"
            placeholder="이름 또는 이메일 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
          />
        </label>
        <FormSelect
          aria-label="부서 필터"
          className="h-11 w-44 shrink-0 rounded-xl border-border bg-white text-sm"
          value={department}
          onValueChange={(value) => setDepartment(value)}
        >
          <option value="all">전체 부서</option>
          <option value="service">서비스팀</option>
          <option value="lab">LAB팀</option>
        </FormSelect>
        <span className="ml-auto self-center text-sm text-muted-foreground">
          전체 {filtered.length}명
        </span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[650px] text-left text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              {['구성원', '로그인 아이디', '부서', '역할', '상태', '관리'].map(
                (h) => (
                  <th key={h} className="px-5 py-4 font-medium">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {filtered.map((e) => (
              <tr
                key={e.id}
                className="border-t border-border/60 transition-colors hover:bg-muted/30"
              >
                <td className="px-5 py-4">
                  <span className="flex items-center gap-3">
                    <UserAvatar name={e.name} />
                    <strong className="font-medium">{e.name}</strong>
                  </span>
                </td>
                <td className="px-5 py-4 text-muted-foreground">{e.loginId}</td>
                <td className="px-5 py-4">
                  {e.department === 'service' ? '서비스팀' : 'LAB팀'}
                </td>
                <td className="px-5 py-4">
                  {e.role === 'LEAD' ? '팀장' : '직원'}
                </td>
                <td className="px-5 py-4">
                  <span
                    className={`rounded-md px-2 py-1 text-xs ${e.active ? 'bg-emerald-50 text-emerald-700' : 'bg-muted text-muted-foreground'}`}
                  >
                    {e.active ? '활성' : '비활성'}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setReset(e);
                      setError('');
                    }}
                  >
                    비밀번호 초기화
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && (
          <div className="grid justify-items-center gap-3 p-12 text-sm text-muted-foreground">
            <Users size={28} />
            검색된 직원이 없어요.
          </div>
        )}
      </div>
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
    </section>
  );
}
