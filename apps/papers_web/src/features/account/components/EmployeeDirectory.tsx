'use client';
import { PageTitle } from '@/components/common/PageTitle';

import { useState } from 'react';
import {
  BookOpen,
  FlaskConical,
  Info,
  KeyRound,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { StatusPanel } from '@/components/common/StatusPanel';
import { departmentName, roleName } from '@/features/department/utils/identity';
import { UserAvatar } from '@/components/common/UserAvatar';
import { useEmployeeDirectory } from '../hooks/useEmployeeDirectory';
import { useEmployeeDialogs } from '../hooks/useEmployeeDialogs';
import { EmployeeDialogs } from './EmployeeDialogs';
import { EmployeeDeleteDialog } from './EmployeeDeleteDialog';
import { EmployeeEditDialog } from './EmployeeEditDialog';
export function EmployeeDirectory() {
  const directory = useEmployeeDirectory();
  const [query, setQuery] = useState('');
  const [department, setDepartment] = useState('all');
  const dialogs = useEmployeeDialogs(directory);
  const { setError, setCreating, setReset } = dialogs;
  if (!directory.allowed)
    return (
      <StatusPanel
        restricted
        title="직원 관리 화면을 열 수 없어요"
        description="직원 계정 생성과 비밀번호 초기화는 관리자만 할 수 있어요."
      />
    );
  const filtered = directory.employees.filter(
    (e) =>
      (department === 'all' || e.department === department) &&
      `${e.name} ${e.loginId}`.toLowerCase().includes(query.toLowerCase()),
  );
  const count = (dept: 'service' | 'lab', role?: 'LEAD' | 'STAFF') =>
    directory.employees.filter(
      (e) => e.department === dept && (!role || e.role === role),
    ).length;
  const stats = [
    {
      key: 'all',
      label: '전체 구성원',
      value: directory.employees.length,
      hint: `활성 ${directory.employees.filter((e) => e.active).length}명`,
      Icon: Users,
      tone: 'bg-[#f6e8ec] text-primary',
    },
    {
      key: 'service',
      label: departmentName.service,
      value: count('service'),
      hint: `팀장 ${count('service', 'LEAD')} · 직원 ${count('service', 'STAFF')}`,
      Icon: BookOpen,
      tone: 'bg-[#eef1fb] text-[#4f62b0]',
    },
    {
      key: 'lab',
      label: departmentName.lab,
      value: count('lab'),
      hint: `팀장 ${count('lab', 'LEAD')} · 직원 ${count('lab', 'STAFF')}`,
      Icon: FlaskConical,
      tone: 'bg-[#eaf4f1] text-[#3f7d70]',
    },
  ];
  return (
    <section
      data-workspace
      className="flex w-full min-w-0 max-w-[1200px] self-center flex-col gap-6 pb-8"
    >
      <header className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-sm font-medium text-muted-foreground">
            관리자 · 구성원
          </span>
          <PageTitle className="mt-1.5 mb-0 text-3xl font-bold tracking-tight sm:text-4xl">
            직원 관리
          </PageTitle>
          <p className="mt-2 mb-0 text-sm text-muted-foreground">
            함께 일하는 구성원의 계정과 소속을 관리하세요.
          </p>
        </div>
        <Button
          className="h-10 rounded-full px-5"
          onClick={() => {
            setError('');
            setCreating(true);
          }}
        >
          <Plus size={16} />
          계정 생성
        </Button>
      </header>
      {!directory.authenticated && (
        <p className="m-0 flex items-start gap-2 rounded-xl bg-[#fbf3ea] px-4 py-3 text-xs leading-5 text-[#7a5a4f]">
          <Info size={14} className="mt-0.5 shrink-0" />
          화면 미리보기예요. 여기서 만든 계정과 임시 비밀번호로는 로그인할 수
          없어요.
        </p>
      )}
      {directory.loading && <p role="status">직원 목록을 불러오는 중이에요.</p>}
      {directory.loadError && (
        <div role="alert" className="grid justify-items-start gap-2">
          <p>{directory.loadError}</p>
          <Button onClick={directory.refresh}>목록 다시 불러오기</Button>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map(({ key, label, value, hint, Icon, tone }) => (
          <div
            key={key}
            className="flex items-center gap-4 rounded-2xl bg-[#f7f7f9] p-5"
          >
            <span
              className={`grid size-11 shrink-0 place-items-center rounded-xl ${tone}`}
            >
              <Icon size={20} />
            </span>
            <div className="min-w-0">
              <p className="m-0 text-xs text-muted-foreground">{label}</p>
              <strong className="mt-1 block text-2xl font-semibold tabular-nums">
                {value}
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  명
                </span>
              </strong>
              <p className="m-0 mt-1 text-[11px] text-muted-foreground">
                {hint}
              </p>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex h-10 w-full items-center gap-2 rounded-full bg-muted/70 px-4 sm:w-80">
          <Search size={16} className="shrink-0 text-muted-foreground" />
          <Input
            aria-label="직원 검색"
            placeholder="이름 또는 이메일 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-full border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
          />
        </label>
        <div
          role="radiogroup"
          aria-label="부서 필터"
          className="flex gap-1 rounded-full bg-muted/70 p-1"
        >
          {[
            ['all', '전체 부서'],
            ['service', departmentName.service],
            ['lab', departmentName.lab],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={department === value}
              onClick={() => setDepartment(value)}
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors aria-checked:bg-white aria-checked:text-foreground aria-checked:shadow-sm"
            >
              {label}
            </button>
          ))}
        </div>
        <span className="ml-auto text-sm text-muted-foreground">
          {filtered.length}명 표시
        </span>
      </div>
      <div className="relative min-w-0 max-w-full overflow-x-auto rounded-2xl border border-border/70 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm whitespace-nowrap">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b border-border/70">
              {['구성원', '부서', '역할', '상태', ''].map((h, i) => (
                <th
                  key={i}
                  className="px-5 py-3.5 font-medium first:pl-6 last:pr-6"
                >
                  {h || <span className="sr-only">관리</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((e) => (
              <tr
                key={e.id}
                className="border-b border-border/50 transition-colors last:border-0 hover:bg-[#fafafb]"
              >
                <td className="py-3.5 pr-5 pl-6">
                  <span className="flex items-center gap-3">
                    <UserAvatar name={e.name} />
                    <span className="grid gap-1">
                      <strong className="font-semibold">{e.name}</strong>
                      <span className="text-xs text-muted-foreground">
                        {e.loginId}
                      </span>
                    </span>
                  </span>
                </td>
                <td className="px-5 py-3.5">
                  <span className="inline-flex items-center gap-2 text-sm">
                    <span
                      aria-hidden
                      className={`size-2 rounded-full ${e.department === 'service' ? 'bg-[#6b7fc7]' : 'bg-[#518e83]'}`}
                    />
                    {departmentName[e.department]}
                  </span>
                </td>
                <td className="px-5 py-3.5">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${e.role === 'LEAD' ? 'bg-[#f6e8ec] text-primary' : 'bg-muted text-[#52525b]'}`}
                  >
                    {roleName[e.role]}
                  </span>
                </td>
                <td className="px-5 py-3.5">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${e.active ? 'text-emerald-700' : 'text-muted-foreground'}`}
                  >
                    <span
                      aria-hidden
                      className={`size-1.5 rounded-full ${e.active ? 'bg-emerald-500' : 'bg-muted-foreground/50'}`}
                    />
                    {e.active ? '활성' : '비활성'}
                  </span>
                  {!e.active && e.deletionDueAt && (
                    <time
                      dateTime={e.deletionDueAt}
                      className="mt-1 block whitespace-nowrap text-xs text-muted-foreground"
                    >
                      {new Date(e.deletionDueAt).toLocaleString('ko-KR', {
                        timeZone: 'Asia/Seoul',
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}{' '}
                      삭제 예정 (KST)
                    </time>
                  )}
                </td>
                <td className="py-3.5 pr-6 pl-5 text-right">
                  <EmployeeEditDialog employee={e} directory={directory} />
                  {!e.active ? (
                    <EmployeeDeleteDialog employee={e} directory={directory} />
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="rounded-full text-xs"
                      onClick={() => {
                        setReset(e);
                        setError('');
                      }}
                    >
                      <KeyRound size={14} />
                      비밀번호 초기화
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!directory.loading && !directory.loadError && !filtered.length && (
          <div className="grid justify-items-center gap-3 p-12 text-sm text-muted-foreground">
            <Users size={28} />
            검색된 직원이 없어요.
          </div>
        )}
      </div>
      <EmployeeDialogs {...dialogs} />
    </section>
  );
}
