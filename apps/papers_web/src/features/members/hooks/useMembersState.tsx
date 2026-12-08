'use client';
import { updateMember } from '@/features/members/api/members';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import { sessionKey } from '@/lib/api/query-client';
import { managementClassNames } from '@/components/common/ManagementStyles';

import { writeRawMany } from '@/store/preview-store';
import { useProduct, roleLabel } from '@/providers/ProductProvider';

import { useSession } from '@/features/auth/api/session';
import { useEffect, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui';

import { useStored } from '@/features/workspace/hooks/useStored';

import { seed } from '@/features/members/__fixtures__/members';
export function useMembersState({
  base,
  space,
  invite = false,
}: {
  base: string;
  space: string;
  invite?: boolean;
}) {
  const product = useProduct();
  const session = useSession(false);
  const mutation = useApiMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
    invalidate: () => [
      sessionKey,
      ...(product?.account.user ? [['private', product.account.user.id]] : []),
    ],
    errorToast: false,
  });
  const busy = mutation.isPending;
  const companyPolicy = product?.account.companies?.find(
    (c) => c.id === product.space?.companyId,
  );
  const admin =
    !product ||
    !!companyPolicy?.isAdministrator ||
    product.space?.role === 'admin';
  const managedCompany = companyPolicy?.policyVersion === 2;
  const [localMembers, setMembers] = useStored(base + '/members', seed);
  const [localRemoved] = useStored<
    { member: (typeof seed)[number]; removedAt: number }[]
  >(base + '/removed-members', []);
  const members = product
    ? product.companyMembers.map((m) => ({
        name: m.name,
        email: m.email ?? m.id,
        role: roleLabel[m.role],
      }))
    : localMembers;
  const removed = product
    ? product.companyMembers
        .filter((m) => m.status === 'disabled')
        .map((m) => ({
          member: {
            name: m.name,
            email: m.email ?? m.id,
            role: roleLabel[m.role],
          },
          removedAt: 0,
        }))
    : localRemoved;
  async function changeServer(
    member: (typeof seed)[number],
    body: { role?: string; status?: string },
  ) {
    if (!product?.space || busy) return false;
    const target = product.companyMembers.find(
      (m) => (m.email ?? m.id) === member.email,
    );
    if (!target) return false;
    setRoleError('');
    try {
      await mutation.mutateAsync(() =>
        updateMember(
          product.space!.companyId,
          target.id,
          body,
          product.account.csrfToken,
        ),
      );
      return true;
    } catch (e) {
      setRoleError(e instanceof Error ? e.message : '변경하지 못했어요.');
      return false;
    }
  }
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [view, setView] = useState<'chart' | 'list'>('chart');
  const changeMembership = (next: typeof seed, archive: typeof removed) => {
    const memberKey = 'pb-ui-' + base + '/members',
      archiveKey = 'pb-ui-' + base + '/removed-members';
    // 두 키를 함께 쓰고, 실패하면 스토어가 이전 값으로 되돌린다.
    if (
      writeRawMany([
        [archiveKey, JSON.stringify(archive)],
        [memberKey, JSON.stringify(next)],
      ])
    )
      return true;
    M('변경을 저장하지 못했어요. 다시 시도해 주세요.');
    return false;
  };
  const [roleFilter, setRoleFilter] = useState('전체'),
    [q, Q] = useState(''),
    [msg, M] = useState('');
  const [roleChange, setRoleChange] = useState<{
    member: (typeof seed)[number];
    role: string;
  } | null>(null);
  const [roleError, setRoleError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(Boolean(invite));
  const [removing, setRemoving] = useState<(typeof seed)[number] | null>(null);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => M(''), 2500);
    return () => clearTimeout(id);
  }, [msg]);
  const inactive = (email: string) =>
    removed.find((entry) => entry.member.email === email);
  // Keep inactive people in their original roster position without restoring access.
  const roster = [
    ...members,
    ...removed
      .filter((entry) => !members.some((m) => m.email === entry.member.email))
      .map((entry) => entry.member),
  ].sort((a, b) => {
    const ai = seed.findIndex((m) => m.email === a.email),
      bi = seed.findIndex((m) => m.email === b.email);
    return (ai < 0 ? seed.length : ai) - (bi < 0 ? seed.length : bi);
  });
  async function restore(member: (typeof seed)[number]) {
    if (product) {
      if (await changeServer(member, { status: 'active' }))
        M('다시 활성화했어요.');
      return;
    }
    if (
      changeMembership(
        [...members, member],
        removed.filter((entry) => entry.member.email !== member.email),
      )
    )
      M('다시 활성화했어요.');
  }
  function memberActions(m: (typeof seed)[number]) {
    const archived = inactive(m.email);
    if (!admin || managedCompany || (!product && m.role === '임원'))
      return (
        <span
          className={managementClassNames('memberActionSpace')}
          aria-hidden
        />
      );
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            disabled={busy}
            size="icon"
            variant="ghost"
            className={managementClassNames('memberMore')}
            aria-label={m.name + ' 관리'}
          >
            <MoreHorizontal size={18} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {archived ? (
            <DropdownMenuItem
              disabled={!product && now - archived.removedAt >= 30 * 86400000}
              onSelect={() => restore(m)}
            >
              다시 활성화
            </DropdownMenuItem>
          ) : (
            <>
              {(product
                ? ['관리자', '임원', '팀장', '직원']
                : m.role !== '관리자'
                  ? ['팀장', '직원']
                  : []
              )
                .filter((role) => role !== m.role)
                .map((role) => (
                  <DropdownMenuItem
                    key={role}
                    onSelect={() => {
                      setRoleError('');
                      setRoleChange({ member: m, role });
                    }}
                  >
                    {role}으로 변경
                  </DropdownMenuItem>
                ))}
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setRemoving(m)}
              >
                비활성화
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
  const filtered = roster.filter(
    (m) =>
      (m.name + m.email)
        .toLocaleLowerCase()
        .includes(q.trim().toLocaleLowerCase()) &&
      (roleFilter === '전체' || m.role === roleFilter),
  );

  return {
    base,
    space,
    invite,
    product,
    session,
    busy,
    companyPolicy,
    admin,
    managedCompany,
    localMembers,
    setMembers,
    localRemoved,
    members,
    removed,
    changeServer,
    now,
    setNow,
    view,
    setView,
    changeMembership,
    roleFilter,
    setRoleFilter,
    q,
    Q,
    msg,
    M,
    roleChange,
    setRoleChange,
    roleError,
    setRoleError,
    dialogOpen,
    setDialogOpen,
    removing,
    setRemoving,
    inactive,
    roster,
    restore,
    memberActions,
    filtered,
  };
}
export type MembersState = ReturnType<typeof useMembersState>;
