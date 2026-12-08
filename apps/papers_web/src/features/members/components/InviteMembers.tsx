'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';
import { WorkspaceInviteForm } from '@/features/workspace/components/WorkspacePeople';
import {
  WorkspaceMuted,
  WorkspaceField,
  WorkspaceActions,
} from '@/features/workspace/components/WorkspacePrimitives';

import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui';

import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';

import { useInviteMembersState } from '../hooks/useInviteMembersState';
import { InviteMembersForm } from './InviteMembersForm';
export function InviteMembers(
  props: Parameters<typeof useInviteMembersState>[0],
) {
  const model = useInviteMembersState(props);
  const {
    onClose,
    product,
    links,
    emails,
    spaces,
    error,
    sending,
    inviteMembersOnSubmit,
  } = model;
  return (
    <WorkspaceDialog
      className={managementClassNames('memberInviteDialog sm:max-w-[560px]')}
      title="구성원 초대"
      open
      onOpenChange={(open) => !open && !sending && onClose()}
    >
      <WorkspaceInviteForm>
        <form
          className={managementClassNames('inviteForm memberInviteForm')}
          noValidate
          onSubmit={inviteMembersOnSubmit}
        >
          <WorkspaceMuted>
            <p className={managementClassNames('muted')}>
              초대할 팀원의 이메일과 역할, 참여할 부서를 정해 주세요.
            </p>
          </WorkspaceMuted>
          <InviteMembersForm {...model} />
          {product && (
            <p>
              초대 링크를 생성한 뒤 팀원에게 직접 전달해 주세요. 이메일은 자동
              발송되지 않아요.
            </p>
          )}
          {links.map((link, i) => (
            <WorkspaceField key={link.email + i}>
              <label
                className={managementClassNames('field')}
                key={link.email + i}
              >
                {link.email}
                <input
                  readOnly
                  value={link.url}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label={link.email + ' 초대 링크'}
                />
              </label>
            </WorkspaceField>
          ))}
          {error && (
            <p className={managementClassNames('managementError')} role="alert">
              {error}
            </p>
          )}
          <WorkspaceActions>
            <div
              className={marketingClassNames(
                catalogClassNames(managementClassNames('actions')),
              )}
            >
              <Button
                type="button"
                variant="outline"
                disabled={sending}
                onClick={onClose}
              >
                취소
              </Button>
              <Button
                type="submit"
                disabled={sending || !emails.length || !spaces.length}
              >
                {sending ? (
                  <LoaderCircle className={'animate-spin'} size={16} />
                ) : null}
                {product ? '초대 링크 만들기' : '초대 메일 보내기'}
                {emails.length ? ` (${emails.length}명)` : ''}
              </Button>
            </div>
          </WorkspaceActions>
        </form>
      </WorkspaceInviteForm>
    </WorkspaceDialog>
  );
}
