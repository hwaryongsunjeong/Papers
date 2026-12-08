'use client';
import { catalogClassNames } from "@/features/catalog/components/catalogStyles";

import { managementClassNames } from "@/components/common/ManagementStyles";
import { WorkspaceRoleChoices, WorkspaceSpaceChoices } from '@/features/workspace/components/WorkspacePeople';
import { WorkspaceField } from '@/features/workspace/components/WorkspacePrimitives';

import { Info, X } from 'lucide-react';
import { Checkbox } from '@/components/ui';
import { SpaceAvatar as Initial } from '@/components/common/SpaceAvatar';
import { sampleIds, sampleName } from '@/features/home/__fixtures__/sample';

import { Field } from '@/features/workspace/components/UI';

import { validEmail } from '@/features/members/utils/InviteMembersSupport';
import type { InviteMembersState } from '../hooks/useInviteMembersState';
export function InviteMembersSection1(model: InviteMembersState) {
 const { space, product, emails, setEmails, draft, setDraft, spaces, setSpaces, setError, sending, add } = model;
 return (
<fieldset disabled={sending}>
          <WorkspaceField><label className={catalogClassNames(managementClassNames("field"))} htmlFor="invite-email">
            이메일
          </label></WorkspaceField>
          <div
            className={catalogClassNames(managementClassNames("inviteEmailBox"))}
            onClick={(e) => {
              if (e.target === e.currentTarget)
                e.currentTarget.querySelector('input')?.focus();
            }}
          >
            {emails.map((email) => (
              <span
                className={catalogClassNames(managementClassNames("inviteEmailChip"))}
                data-invalid={!validEmail(email)}
                key={email}
              >
                {email}
                <button
                  type="button"
                  aria-label={email + ' 제거'}
                  onClick={() => {
                    setEmails(emails.filter((s) => s !== email));
                    setError('');
                  }}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
            <input
              id="invite-email"
              name="emails"
              autoComplete="off"
              inputMode="email"
              value={draft}
              placeholder="이메일을 입력하고 Enter"
              aria-invalid={emails.some((email) => !validEmail(email))}
              aria-describedby="invite-email-help"
              onChange={(e) => {
                const value = e.target.value;
                if (/[,\s]$/.test(value)) add(value);
                else {
                  setDraft(value);
                  setError('');
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (draft.trim()) add(draft);
                }
                if (e.key === 'Backspace' && !draft)
                  setEmails(emails.slice(0, -1));
              }}
              onBlur={() => draft.trim() && add(draft)}
            />
          </div>
          <small id="invite-email-help">
            여러 명을 한 번에 초대할 수 있어요.
          </small>
          <WorkspaceRoleChoices><fieldset className={catalogClassNames(managementClassNames("roleChoices"))}>
            <legend>역할</legend>
            {['직원', '팀장'].map((role, i) => (
              <label key={role}>
                <input
                  type="radio"
                  name="role"
                  value={role}
                  defaultChecked={!i}
                />
                {role}
              </label>
            ))}
          </fieldset></WorkspaceRoleChoices>
          <small>임원과 관리자 역할은 초대로 지정할 수 없어요.</small>
          <WorkspaceSpaceChoices><fieldset className={catalogClassNames(managementClassNames("spaceChoices"))}>
            <legend>참여할 부서</legend>
            {(product
              ? product.spaces
                  .filter((s) => s.companyId === product.space?.companyId)
                  .map((s) => s.id)
              : sampleIds.includes(space)
                ? sampleIds
                : [space]
            ).map((id, i) => (
              <label key={id}>
                <Initial
                  name={
                    product?.spaces.find((s) => s.id === id)?.name ??
                    sampleName(id)
                  }
                  color={
                    [
                      'var(--pb-text-secondary)',
                      'var(--pb-avatar-jeong)',
                      'var(--pb-avatar-kim)',
                    ][i % 3]
                  }
                  small
                />
                {product?.spaces.find((s) => s.id === id)?.name ??
                  sampleName(id)}
                <Checkbox
                  checked={spaces.includes(id)}
                  onCheckedChange={(checked) =>
                    setSpaces(
                      checked === true
                        ? [...spaces, id]
                        : spaces.filter((s) => s !== id),
                    )
                  }
                />
              </label>
            ))}
          </fieldset></WorkspaceSpaceChoices>
          {!product && (
            <Field name="메시지 (선택)">
              <textarea
                name="message"
                placeholder="함께 일하게 되어 반가워요! 아래 링크로 참여해 주세요."
              />
            </Field>
          )}
          <p className={catalogClassNames(managementClassNames("inviteExpiry"))}>
            <Info size={16} />
            초대 링크는 7일 동안 유효해요. 만료되면 다시 보낼 수 있어요.
          </p>
        </fieldset>
 );
}
