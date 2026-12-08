'use client';
import {
  updateMember,
  membersOptions,
  type Person,
} from '@/features/members/api/members';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useApiMutation } from '@/lib/api/use-api-mutation';
import { apiKey } from '@/lib/api/query-client';
import { useState } from 'react';
import { type Account } from '@/lib/api/client';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button } from '@/components/ui';
import { UserAvatar } from '@/components/common/UserAvatar';
const labels: Record<string, string> = {
  admin: '관리자',
  executive: '임원',
  leader: '팀장',
  member: '직원',
};
export function ConnectedMembers({
  account,
  companyId,
  onChanged,
}: {
  account: Account;
  companyId: string;
  onChanged: () => Promise<unknown>;
}) {
  const [error, E] = useState(''),
    [pending, S] = useState<{
      person: Person;
      role?: string;
      status?: string;
    } | null>(null);
  const admin =
    account.companies?.find((c) => c.id === companyId)?.role === 'admin';
  const query = useQuery(membersOptions(account.user!.id, companyId));
  const client = useQueryClient();
  const mutation = useApiMutation({
    mutationFn: (input: { id: string; role?: string; status?: string }, csrf) =>
      updateMember(
        companyId,
        input.id,
        { role: input.role, status: input.status },
        csrf,
      ),
    errorToast: false,
    onSuccess: async () => {
      await client.invalidateQueries(
        {
          queryKey: apiKey(
            account.user!.id,
            'identity',
            `/companies/${companyId}/members`,
          ),
        },
        { throwOnError: true },
      );
      S(null);
      await onChanged();
    },
  });
  const busy = mutation.isPending;
  const people = query.isError ? [] : (query.data ?? []);
  if (account.companies?.find((c) => c.id === companyId)?.policyVersion === 2)
    return (
      <section className="rounded-2xl border p-5">
        <h2 className="font-semibold">회사 구성원 관리</h2>
        <p className="my-3 text-sm text-muted-foreground">
          역할과 부서 배정은 사원 관리보드에서 관리해요.
        </p>
        <a href={'/companies/' + companyId + '/employees'}>
          사원 관리보드 열기
        </a>
      </section>
    );
  return (
    <section className="rounded-2xl border bg-white p-5">
      <h2 className="mb-4 font-semibold">회사 구성원</h2>
      {query.isPending && <p role="status">구성원을 불러오고 있어요.</p>}
      {query.isError && (
        <p role="alert">
          {query.error.message}
          <button type="button" onClick={() => void query.refetch()}>
            다시 시도
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="mb-4 text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {people.map((p) => (
          <article
            key={p.id}
            className={
              'rounded-xl border p-4 ' +
              (p.status === 'disabled' ? 'opacity-50' : '')
            }
          >
            <div className="flex items-center gap-3">
              <UserAvatar name={p.name} />
              <div className="min-w-0">
                <b className="block text-sm">{p.name}</b>
                <small className="block truncate text-muted-foreground">
                  {p.email}
                </small>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2">
              {admin ? (
                <select
                  className="rounded-lg border bg-white p-2 text-xs"
                  aria-label={p.name + ' 권한'}
                  value={p.role}
                  disabled={busy}
                  onChange={(e) => S({ person: p, role: e.target.value })}
                >
                  {Object.entries(labels).map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
              ) : (
                <small>{labels[p.role]}</small>
              )}
              {admin && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    S({
                      person: p,
                      status: p.status === 'active' ? 'disabled' : 'active',
                    })
                  }
                >
                  {p.status === 'active' ? '비활성화' : '활성화'}
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
      <WorkspaceDialog
        open={!!pending}
        onOpenChange={(open) => {
          if (!open && !busy) S(null);
        }}
        title={
          pending?.role
            ? '권한을 변경하시겠습니까?'
            : '구성원 상태를 변경하시겠습니까?'
        }
      >
        <p>
          {pending?.person.name} 님을{' '}
          {pending?.role
            ? labels[pending.role]
            : pending?.status === 'active'
              ? '활성'
              : '비활성'}{' '}
          상태로 변경합니다.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={() => S(null)}>
            취소
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              if (!pending || busy) return;
              E('');
              try {
                await mutation.mutateAsync({
                  id: pending.person.id,
                  ...(pending.role ? { role: pending.role } : {}),
                  ...(pending.status ? { status: pending.status } : {}),
                });
              } catch (e) {
                E(e instanceof Error ? e.message : '변경하지 못했어요.');
              }
            }}
          >
            {busy ? '적용 중…' : '변경'}
          </Button>
        </div>
      </WorkspaceDialog>
    </section>
  );
}
