'use client';
import { WorkspaceInviteForm, WorkspaceRoleChoices, WorkspaceSpaceChoices } from '@/features/workspace/components/WorkspacePeople';
import { WorkspaceMuted, WorkspaceField, WorkspaceActions } from '@/features/workspace/components/WorkspacePrimitives';

import { useProduct } from '@/features/workspace/model/ProductProvider';
import { api } from '@/lib/api/client';
import { useEffect, useRef, useState } from 'react';
import { Info, LoaderCircle, X } from 'lucide-react';
import { Button, Checkbox } from '@/components/ui';
import { SpaceAvatar as Initial } from '@/components/common/SpaceAvatar';
import { sampleIds, sampleName } from '@/features/home/__fixtures__/sample';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Field } from '@/features/workspace/components/UI';
import { save } from '@/features/workspace/model/fixtures';

const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
export function InviteMembers({
  base,
  space,
  onClose,
  onSuccess,
}: {
  base: string;
  space: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const product = useProduct();
  const [links, setLinks] = useState<{ email: string; url: string }[]>([]);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const [emails, setEmails] = useState<string[]>([]),
    [draft, setDraft] = useState(''),
    [spaces, setSpaces] = useState([space]);
  const [error, setError] = useState(''),
    [sending, setSending] = useState(false);
  const add = (value: string) => {
    const added = value.split(/[,\s]+/).filter(Boolean);
    setEmails((current) => [...new Set([...current, ...added])]);
    setDraft('');
    setError('');
    return [...new Set([...emails, ...added])];
  };
  return (
    <WorkspaceDialog
      className="memberInviteDialog sm:max-w-[560px]"
      title="구성원 초대"
      open
      onOpenChange={(open) => !open && !sending && onClose()}
    >
      <WorkspaceInviteForm><form
        className="inviteForm memberInviteForm"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (sending) return;
          const form = e.currentTarget;
          const all = draft.trim() ? add(draft) : emails;
          if (!all.length || all.some((email) => !validEmail(email))) {
            setError('이메일 형식을 확인해 주세요.');
            form.querySelector<HTMLInputElement>('#invite-email')?.focus();
            return;
          }
          if (!spaces.length) {
            setError('부서를 한 개 이상 선택해 주세요.');
            return;
          }
          const data = new FormData(form);
          setSending(true);
          if (product?.space) {
            setError('');
            try {
              for (const email of all) {
                const result = await api<{ token: string }>(
                  'identity',
                  `/companies/${product.space.companyId}/invites`,
                  {
                    method: 'POST',
                    csrf: product.account.csrfToken,
                    body: {
                      email,
                      role: data.get('role') === '팀장' ? 'leader' : 'member',
                      spaceIds: spaces,
                    },
                  },
                );
                setLinks((current) => [
                  ...current,
                  { email, url: location.origin + '/invite/' + result.token },
                ]);
                setEmails((current) => current.filter((v) => v !== email));
              }
            } catch (e) {
              setError(
                e instanceof Error ? e.message : '초대 링크를 만들지 못했어요.',
              );
            } finally {
              setSending(false);
            }
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 250));
          if (!active.current) return;
          if (
            !save(base + '/invite', {
              spaceIds: spaces,
              email: all.join(','),
              emails: all,
              role: data.get('role'),
              message: data.get('message'),
            })
          ) {
            setSending(false);
            setError('초대 미리보기를 저장하지 못했어요. 다시 시도해 주세요.');
            return;
          }
          onSuccess();
        }}
      >
        <WorkspaceMuted><p className="muted">
          초대할 팀원의 이메일과 역할, 참여할 부서를 정해 주세요.
        </p></WorkspaceMuted>
        <fieldset disabled={sending}>
          <WorkspaceField><label className="field" htmlFor="invite-email">
            이메일
          </label></WorkspaceField>
          <div
            className="inviteEmailBox"
            onClick={(e) => {
              if (e.target === e.currentTarget)
                e.currentTarget.querySelector('input')?.focus();
            }}
          >
            {emails.map((email) => (
              <span
                className="inviteEmailChip"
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
          <WorkspaceRoleChoices><fieldset className="roleChoices">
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
          <WorkspaceSpaceChoices><fieldset className="spaceChoices">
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
          <p className="inviteExpiry">
            <Info size={16} />
            초대 링크는 7일 동안 유효해요. 만료되면 다시 보낼 수 있어요.
          </p>
        </fieldset>
        {product && (
          <p>
            초대 링크를 생성한 뒤 팀원에게 직접 전달해 주세요. 이메일은 자동
            발송되지 않아요.
          </p>
        )}
        {links.map((link, i) => (
          <WorkspaceField key={link.email + i}><label className="field" key={link.email + i}>
            {link.email}
            <input
              readOnly
              value={link.url}
              onFocus={(e) => e.currentTarget.select()}
              aria-label={link.email + ' 초대 링크'}
            />
          </label></WorkspaceField>
        ))}
        {error && (
          <p className="managementError" role="alert">
            {error}
          </p>
        )}
        <WorkspaceActions><div className="actions">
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
              <LoaderCircle className="animate-spin" size={16} />
            ) : null}
            {product ? '초대 링크 만들기' : '초대 메일 보내기'}
            {emails.length ? ` (${emails.length}명)` : ''}
          </Button>
        </div></WorkspaceActions>
      </form></WorkspaceInviteForm>
    </WorkspaceDialog>
  );
}
