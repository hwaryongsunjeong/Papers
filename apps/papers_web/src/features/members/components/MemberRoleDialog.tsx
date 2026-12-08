'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import { WorkspaceActions } from '@/features/workspace/components/WorkspacePrimitives';

import { roleLabel } from '@/providers/ProductProvider';

import { Button } from '@/components/ui';

import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';

import type { MembersState } from '../hooks/useMembersState';
export function MemberRoleDialog(model: MembersState) {
  const {
    product,
    busy,
    setMembers,
    changeServer,
    M,
    roleChange,
    setRoleChange,
    roleError,
    setRoleError,
  } = model;
  return (
    <WorkspaceDialog
      title="권한을 변경하시겠습니까?"
      open={!!roleChange}
      onOpenChange={(open) => {
        if (!open && !busy) setRoleChange(null);
      }}
    >
      <p>
        <strong>{roleChange?.member.name}</strong> 님의 권한을{' '}
        {roleChange?.member.role}에서 <strong>{roleChange?.role}</strong>으로
        변경합니다.
      </p>
      <p>변경한 권한에 따라 사용할 수 있는 기능이 달라져요.</p>
      {roleError && <p role="alert">{roleError}</p>}
      <WorkspaceActions>
        <div
          className={marketingClassNames(
            catalogClassNames(managementClassNames('actions')),
          )}
        >
          <Button
            disabled={busy}
            variant="outline"
            onClick={() => setRoleChange(null)}
          >
            취소
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              if (!roleChange) return;
              if (product) {
                if (
                  await changeServer(roleChange.member, {
                    role: Object.keys(roleLabel).find(
                      (key) => roleLabel[key] === roleChange.role,
                    ),
                  })
                )
                  setRoleChange(null);
                return;
              }
              if (
                setMembers((current) =>
                  current.map((person) =>
                    person.email === roleChange.member.email
                      ? { ...person, role: roleChange.role }
                      : person,
                  ),
                )
              ) {
                M('권한을 변경했어요.');
                setRoleChange(null);
              } else
                setRoleError('권한을 저장하지 못했어요. 다시 시도해 주세요.');
            }}
          >
            변경
          </Button>
        </div>
      </WorkspaceActions>
    </WorkspaceDialog>
  );
}
