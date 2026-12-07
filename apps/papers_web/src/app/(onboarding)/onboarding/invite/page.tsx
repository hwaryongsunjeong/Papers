'use client';
import { useState, useSyncExternalStore } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Onboarding } from '../Onboarding';
import { Button } from '@/components/ui/button';
import { OptionSelect } from '@/components/ui/option-select';
import { save } from '@/features/workspace/model/fixtures';
import { readSpace } from '@/features/spaces/model/spacePreview';
import { useSession } from '@/features/auth/api/session';
import { subscribe } from '@/features/workspace/model/useStored';
import { api } from '@/lib/api/client';
type Invitation = { email: string; url: string };
export default function InvitePage() {
  const router = useRouter();
  const params = useSearchParams();
  const preview = params.get('preview') === '1';
  const [emails, setEmails] = useState('');
  const [role, setRole] = useState('직원');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const session = useSession();
  const account = session.account;
  const rawSpace = useSyncExternalStore(
    subscribe,
    () => JSON.stringify(readSpace()),
    () => 'null',
  );
  const space =
    account?.spaces?.find((s) => s.id === params.get('space')) ??
    (preview ? (JSON.parse(rawSpace) as ReturnType<typeof readSpace>) : null);
  const server = !!(account?.user && space?.companyId);
  return (
    <Onboarding
      caption={
        <>
          함께할 팀원을
          <br />
          초대해 보세요
        </>
      }
      detail="스페이스에서 함께 쓰고, 검토하고, 공유해요."
      title="팀원 초대하기"
      description="이메일을 한 번에 입력하거나, 나중에 초대할 수 있어요."
    >
      {done ? (
        <div className="grid gap-5">
          <h2>
            {server ? '초대 링크를 만들었어요' : '초대 목록을 준비했어요'}
          </h2>
          {server ? (
            <>
              <p>
                각 팀원에게 초대 링크를 전달해 주세요. 링크는 7일 동안 유효해요.
              </p>
              {invitations.map((invite) => (
                <label className="grid gap-2 text-sm" key={invite.email}>
                  {invite.email}
                  <input
                    readOnly
                    value={invite.url}
                    onFocus={(e) => e.target.select()}
                    className="w-full rounded-xl border p-3"
                  />
                </label>
              ))}
            </>
          ) : (
            <p>
              초대할 팀원을 저장했어요. 초대 링크는 로그인한 계정의 스페이스에서
              만들 수 있어요.
            </p>
          )}
          <Button onClick={() => router.push('/')}>홈으로 이동</Button>
        </div>
      ) : (
        <form
          className="grid gap-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || session.isPending) return;
            if (!server && !preview) {
              setError('스페이스를 먼저 선택해 주세요.');
              return;
            }
            if (session.isError || (space?.companyId && !account?.user)) {
              setError(
                '계정을 확인하지 못했어요. 다시 로그인한 뒤 초대해 주세요.',
              );
              return;
            }
            const list = [
              ...new Set(
                emails
                  .split(/[,;\s]+/)
                  .filter(Boolean)
                  .map((v) => v.toLowerCase()),
              ),
            ];
            if (
              !list.length ||
              list.some((email) => !/^\S+@[^\s@]+\.[^\s@]+$/.test(email))
            ) {
              setError('초대할 이메일 주소를 확인해 주세요.');
              return;
            }
            setBusy(true);
            setError('');
            try {
              if (server) {
                const completed = [...invitations];
                for (const email of list) {
                  if (completed.some((invite) => invite.email === email))
                    continue;
                  const result = await api<{ token: string }>(
                    'identity',
                    '/companies/' + space!.companyId + '/invites',
                    {
                      method: 'POST',
                      csrf: account!.csrfToken,
                      body: {
                        email,
                        role: role === '팀장' ? 'leader' : 'member',
                        spaceIds: [space!.id],
                      },
                    },
                  );
                  completed.push({
                    email,
                    url:
                      location.origin +
                      '/invite/' +
                      encodeURIComponent(result.token),
                  });
                  setInvitations([...completed]);
                }
              } else if (
                !save('/spaces/' + (space?.id || 'local') + '/invite', {
                  emails: list,
                  email: list.join(','),
                  spaceIds: [space?.id || 'local'],
                  role,
                })
              )
                throw new Error('초대 목록을 저장하지 못했어요.');
              setDone(true);
            } catch (e) {
              setError(
                (e instanceof Error ? e.message : '초대를 만들지 못했어요.') +
                  ' 완료된 초대는 유지되며 다시 시도하면 남은 대상만 처리해요.',
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="grid gap-2 text-sm">
            이메일 *
            <textarea
              required
              disabled={busy}
              rows={5}
              value={emails}
              onChange={(e) => {
                setEmails(e.target.value);
                setError('');
              }}
              placeholder={'team@company.com\nmember@company.com'}
              className="rounded-xl border p-3"
            />
            <small className="text-muted-foreground">
              쉼표 또는 줄바꿈으로 여러 명을 추가하세요.
            </small>
          </label>
          <label className="grid gap-2 text-sm">
            역할
            <OptionSelect
              disabled={busy}
              label="초대 역할"
              value={role}
              onChange={setRole}
              options={['직원', '팀장'].map((value) => ({
                value,
                label: value,
              }))}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <Button type="submit" disabled={busy}>
            {busy
              ? '초대를 준비하고 있어요…'
              : server
                ? '초대 링크 만들기'
                : '초대 목록 저장'}
          </Button>
          <Button
            type="button"
            disabled={busy}
            variant="ghost"
            onClick={() => router.push('/')}
          >
            건너뛰기
          </Button>
        </form>
      )}
    </Onboarding>
  );
}
