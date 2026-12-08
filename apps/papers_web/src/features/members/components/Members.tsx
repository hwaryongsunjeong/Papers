'use client';
import { marketingClassNames } from "@/features/marketing/components/marketingStyles";

import { catalogClassNames } from "@/features/catalog/components/catalogStyles";

import { managementClassNames } from "@/components/common/ManagementStyles";

import { WorkspaceActions } from '@/features/workspace/components/WorkspacePrimitives';

import Link from 'next/link';

import { Network, List, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui';

import { Workspace, Tabs } from '@/features/workspace/components/UI';

import { sampleName } from '@/features/home/__fixtures__/sample';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { InviteMembers } from '@/features/members/components/InviteMembers';
import { roles } from '@/features/members/__fixtures__/members';
import { useMembersState } from '../hooks/useMembersState';
import { MemberOrganizationChart } from './MemberOrganizationChart';
import { MemberRosterTable } from './MemberRosterTable';
import { MemberRoleDialog } from './MemberRoleDialog';
export function Members(props: Parameters<typeof useMembersState>[0]) {
 const model = useMembersState(props);
 const { base, space, product, busy, companyPolicy, admin, managedCompany, members, removed, changeServer, view, setView, changeMembership, roleFilter, setRoleFilter, q, Q, msg, M, roleError, dialogOpen, setDialogOpen, removing, setRemoving, roster } = model;
 return (
    <Workspace title="구성원" space={space}>
      <p className={marketingClassNames(catalogClassNames(managementClassNames("memberSubtitle")))}>
        {product
          ? (product.account.companies?.find(
              (c) => c.id === product.space?.companyId,
            )?.name ?? '회사') + '의 구성원이에요'
          : sampleName(space) + ' 부서에 있는 사람들이에요'}
        {removed.length > 0 && (
          <span>
            {' '}
            · 활동 구성원 {members.length}명 · 비활성 {removed.length}명
          </span>
        )}
      </p>
      <div className={marketingClassNames(catalogClassNames(managementClassNames("memberToolbar")))}>
        <label className={marketingClassNames(catalogClassNames(managementClassNames("memberSearch")))}>
          <Search size={17} />
          <input
            aria-label="구성원 검색"
            placeholder="이름 또는 이메일 검색"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
        </label>
        {admin && product?.space && !managedCompany && (
          <Button asChild variant="outline">
            <Link
              href={
                '/onboarding/administrator?company=' + product.space.companyId
              }
            >
              관리자 계정 추가
            </Link>
          </Button>
        )}
        {admin && managedCompany && (
          <Button asChild variant="outline">
            <Link href={`/companies/${companyPolicy!.id}/employees`}>
              사원 관리보드
            </Link>
          </Button>
        )}
        <Button disabled={!admin} onClick={() => setDialogOpen(true)}>
          <Plus size={17} />
          초대하기
        </Button>
      </div>
      <div className={marketingClassNames(catalogClassNames(managementClassNames("memberFilterBar")))}>
        <Tabs
          items={roles}
          value={roleFilter}
          onChange={setRoleFilter}
          label={(role) => (
            <>
              {role}
              <span className={marketingClassNames(catalogClassNames(managementClassNames("memberFilterCount")))}>
                {role === '전체'
                  ? roster.length
                  : roster.filter((m) => m.role === role).length}
              </span>
            </>
          )}
        />
        <div
          className={marketingClassNames(catalogClassNames(managementClassNames("memberViewSwitch")))}
          role="group"
          aria-label="구성원 보기 방식"
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label="조직도 보기"
            aria-pressed={view === 'chart'}
            onClick={() => setView('chart')}
          >
            <Network size={18} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="리스트 보기"
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
          >
            <List size={18} />
          </Button>
        </div>
      </div>
      {view === 'chart' && (
        <MemberOrganizationChart {...model} />
      )}
      <MemberRosterTable {...model} />
      {msg && (
        <p role="status" className={marketingClassNames(catalogClassNames(managementClassNames("managementToast")))}>
          {msg}
        </p>
      )}
      {dialogOpen && (
        <InviteMembers
          base={base}
          space={space}
          onClose={() => setDialogOpen(false)}
          onSuccess={() => {
            setDialogOpen(false);
            M('초대 미리보기를 만들었어요.');
          }}
        />
      )}
      <MemberRoleDialog {...model} />
      <WorkspaceDialog
        title="구성원 비활성화"
        open={Boolean(removing)}
        onOpenChange={(open) => !open && !busy && setRemoving(null)}
      >
        <p>{removing?.name} 님의 부서 참여를 비활성화할까요?</p>
        <p>
          {product
            ? '구성원 목록에는 그대로 남고 회사와 부서 접근이 중지됩니다. 관리자가 다시 활성화할 수 있어요.'
            : '구성원 목록에는 그대로 남고 부서 접근이 중지됩니다. 30일 이내에 다시 활성화할 수 있어요.'}
        </p>
        {roleError && <p role="alert">{roleError}</p>}
        <WorkspaceActions><div className={marketingClassNames(catalogClassNames(managementClassNames("actions")))}>
          <Button
            disabled={busy}
            variant="outline"
            onClick={() => setRemoving(null)}
          >
            취소
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              if (product && removing) {
                if (await changeServer(removing, { status: 'disabled' }))
                  setRemoving(null);
                return;
              }
              if (
                removing &&
                changeMembership(
                  members.filter((m) => m.email !== removing.email),
                  [
                    ...removed.filter((e) => e.member.email !== removing.email),
                    { member: removing, removedAt: Date.now() },
                  ],
                )
              ) {
                setRemoving(null);
                M('비활성화했어요. 목록에서 다시 활성화할 수 있어요.');
              }
            }}
          >
            비활성화
          </Button>
        </div></WorkspaceActions>
      </WorkspaceDialog>
    </Workspace>
  );
}
