'use client';
import { canManageCompany } from '@/features/company/utils/permissions';
import Link from 'next/link';

import { Plus } from 'lucide-react';
import { Button } from '@/components/ui';

import { api } from '@/lib/api/client';
import { inputClass } from '@/features/workspace/utils/fields';
import { useConnectedWorkspace } from '@/features/workspace/hooks/useConnectedWorkspace';

import type { ReactNode } from 'react';
type WorkspaceState = ReturnType<typeof useConnectedWorkspace>;
type WorkspaceViewState = Omit<WorkspaceState, 'account'> & { account: NonNullable<WorkspaceState['account']>; errorBox: ReactNode };
export function ConnectedWorkspaceSidebar(state: WorkspaceViewState) {
 const { account, spaceId, busy, setNotice, space, company, csrf, refreshAccount, run, canLeave, selectSpace } = state;
 return (
<aside className="space-y-5">
          <h2 className="text-sm font-semibold">스페이스</h2>
          {account.spaces?.map((s) => (
            <Button
              key={s.id}
              variant={s.id === spaceId ? 'secondary' : 'ghost'}
              className="w-full justify-start overflow-hidden"
              disabled={busy}
              onClick={() => selectSpace(s)}
            >
              <span
                className="size-3 shrink-0 rounded"
                style={{ background: s.color }}
              />
              <span className="truncate">{s.name}</span>
            </Button>
          ))}
          {space && (
            <Link
              href={'/spaces/' + space.id + '/settings'}
              onClick={(e) => {
                if (!canLeave()) e.preventDefault();
              }}
              className="block rounded-lg border border-border px-3 py-2 text-sm hover:bg-background"
            >
              스페이스 설정
            </Link>
          )}
          {canManageCompany(company) && (
            <form
              className="space-y-3 rounded-xl border bg-white p-4"
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const title = new FormData(form).get('name');
                void run(async () => {
                  await api('identity', `/companies/${company.id}/spaces`, {
                    method: 'POST',
                    csrf,
                    body: { name: title },
                  });
                  await refreshAccount();
                  form.reset();
                  setNotice('스페이스를 만들었어요.');
                });
              }}
            >
              <label className="block text-sm">
                새 스페이스
                <input
                  required
                  maxLength={120}
                  name="name"
                  className={inputClass}
                />
              </label>
              <Button disabled={busy} size="sm">
                <Plus size={14} />
                만들기
              </Button>
            </form>
          )}
          <Link href="/pages" className="block text-xs text-muted-foreground">
            페이지 현황판
          </Link>
        </aside>
);
}
