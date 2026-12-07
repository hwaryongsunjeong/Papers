'use client';
import '@/styles/administrator-setup.css';
import Link from 'next/link';
import { useState, useRef, useCallback, useLayoutEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  Send,
} from 'lucide-react';
import { Onboarding } from '@/app/(onboarding)/onboarding/Onboarding';
import { useSession } from '@/features/auth/api/session';
import { api, type Account } from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { FormField } from '@/components/common/FormField';

type Setup = {
  state: 'required' | 'invited' | 'complete';
  canInvite: boolean;
  pendingEmail?: string;
  expiresAt?: string;
};
function useSetup(
  account: Account | undefined,
  companyId: string | undefined,
  watch = false,
) {
  const path = '/companies/' + companyId + '/administrator-setup';
  return useQuery({
    queryKey: apiKey(account?.user?.id ?? '', 'identity', path),
    queryFn: ({ signal }) => api<Setup>('identity', path, { signal }),
    enabled: !!account?.user && !!companyId,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (q) =>
      watch && q.state.data?.state === 'invited' ? 15000 : false,
    refetchIntervalInBackground: false,
  });
}
export function AdministratorSetupNotice({ account }: { account: Account }) {
  const company = account.companies?.find((c) => c.role === 'executive');
  const query = useSetup(
    account,
    company?.policyVersion === 2 ? undefined : company?.id,
  );
  const owned = account.companies?.find((c) => c.isOwner);
  if (owned)
    return (
      <div className="administratorSetupNotice flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e9d7de] bg-[#fdf7f9] px-5 py-4">
        <div>
          <strong className="text-sm text-[#7a1f2e]">
            {owned.name} 관리자 관리
          </strong>
          <p className="mt-2 text-xs text-muted-foreground">
            관리자를 초대하고 사원 권한을 설정하세요.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/companies/${owned.id}/administrators`}>
            관리자 관리
          </Link>
        </Button>
      </div>
    );
  if (!company || !query.data?.canInvite || query.data.state === 'complete')
    return null;
  return (
    <div className="administratorSetupNotice flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e9d7de] bg-[#fdf7f9] px-5 py-4">
      <div>
        <strong className="text-sm text-[#7a1f2e]">
          {query.data.state === 'invited'
            ? '관리자 초대 수락을 기다리고 있어요'
            : '회사 관리자를 등록해 주세요'}
        </strong>
        <p className="mt-2 text-xs text-muted-foreground">
          {query.data.state === 'invited'
            ? '관리자가 초대를 수락한 뒤 스페이스를 만들고 임원님을 참여자로 초대할 수 있어요.'
            : '별도 관리자 계정을 먼저 등록해 주세요. 관리자가 스페이스를 만들고 임원님을 참여자로 초대할 수 있어요.'}
        </p>
      </div>
      <Button asChild variant="outline">
        <Link href={'/onboarding/administrator?company=' + company.id}>
          관리자 등록 확인
        </Link>
      </Button>
    </div>
  );
}
export function AdministratorSetup() {
  const session = useSession();
  const account = session.account;
  const requested = useSearchParams().get('company');
  const company = requested
    ? account?.companies?.find((c) => c.id === requested)
    : account?.companies?.[0];
  if (company?.policyVersion === 2)
    return (
      <Onboarding
        title="관리자 관리"
        description="여러 관리자를 초대하고 권한을 설정하세요."
        caption="함께 운영하는 회사"
        detail="관리자 관리보드에서 이어가세요."
      >
        <Button asChild>
          <Link href={`/companies/${company.id}/administrators`}>
            관리자 관리보드
          </Link>
        </Button>
      </Onboarding>
    );
  return (
    <AdministratorSetupForm
      key={(account?.user?.id ?? 'anonymous') + ':' + (company?.id ?? '')}
      session={session}
      company={company}
    />
  );
}
function AdministratorSetupForm({
  session,
  company,
}: {
  session: ReturnType<typeof useSession>;
  company: NonNullable<Account['companies']>[number] | undefined;
}) {
  const account = session.account;
  const query = useSetup(account, company?.id, true);
  const [email, setEmail] = useState('');
  const [editingInvite, setEditingInvite] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<{
    message: string;
    state?: Setup['state'];
  }>();
  const [link, setLink] = useState('');
  const [notice, setNotice] = useState('');
  const [confirm, setConfirm] = useState<'replace' | 'next' | null>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const pendingButton = useRef<HTMLButtonElement>(null);
  const stageContainer = useRef<HTMLDivElement>(null);
  const focusRequested = useRef(false);
  const dialogCancelled = useRef(true);
  const complete = query.data?.state === 'complete';
  const existingAdmin = company?.role === 'admin';
  const finished = complete && !existingAdmin;
  const pending = query.data?.state === 'invited';
  const stage = finished
    ? 'complete'
    : link
      ? 'link'
      : pending && !editingInvite && !busy
        ? 'pending'
        : 'form';
  const step = finished || stage === 'pending' ? 3 : stage === 'link' ? 2 : 1;
  const showError = error && error.state === query.data?.state && !finished;
  const expiry = query.data?.expiresAt ? new Date(query.data.expiresAt) : null;

  // Radix closes after its exit animation. Restore again there as well as
  // after React commits the request result; never focus a disabled/unmounted
  // form control. Background queries alone must not move the user's focus.
  const focusStage = useCallback(
    (returnToSubmit = false) => {
      const target = finished
        ? stageContainer.current
        : stage === 'link'
          ? copyButton.current
          : busy
            ? stageContainer.current
            : stage === 'pending'
              ? pendingButton.current
              : returnToSubmit
                ? submitButton.current
                : emailInput.current;
      target?.focus();
    },
    [busy, finished, stage],
  );
  useLayoutEffect(() => {
    if (!focusRequested.current || (confirm && !finished)) return;
    focusStage();
    if (!busy || stage === 'link' || finished) focusRequested.current = false;
  }, [focusStage, confirm, finished, busy, stage]);

  function editInvitation() {
    focusRequested.current = true;
    setEmail(query.data?.pendingEmail ?? '');
    setError(undefined);
    setNotice('');
    setEditingInvite(true);
  }
  async function createInvitation(replacePending = false) {
    if (
      inFlight.current ||
      !account ||
      !company ||
      !query.data?.canInvite ||
      finished
    )
      return;
    inFlight.current = true;
    focusRequested.current = true;
    dialogCancelled.current = false;
    setBusy(true);
    setConfirm(null);
    setError(undefined);
    setNotice('');
    try {
      const result = await api<{ token: string }>(
        'identity',
        '/companies/' + company.id + '/invites',
        {
          method: 'POST',
          csrf: account.csrfToken,
          body: {
            email,
            role: 'admin',
            ...(replacePending ? { replacePending: true } : {}),
          },
        },
      );
      setLink(window.location.origin + '/invite/' + result.token);
      setEditingInvite(false);
      await query.refetch();
    } catch (e) {
      // Reconcile a possible concurrent invitation, but keep the failed action
      // visible until editing resumes or the server advances to completion.
      const latest = await query.refetch();
      setError({
        message:
          e instanceof Error ? e.message : '초대 링크를 만들지 못했어요.',
        state: latest.data?.state,
      });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <Onboarding
      className="administratorSetup"
      caption={
        <>
          문서 업무와
          <br />
          회사 관리를 나눠요
        </>
      }
      detail="임원은 문서 업무를, 관리자는 구성원과 스페이스 운영을 담당해요."
      title={
        existingAdmin ? '관리자 계정 추가하기' : '관리자 계정을 등록하세요'
      }
      description="회사 운영을 맡길 분을 초대해 주세요."
    >
      <ol className="administratorSteps" aria-label="관리자 등록 순서">
        {['이메일 입력', '초대 링크 전달', '관리자 가입'].map((label, i) => (
          <li
            key={label}
            data-active={step === i + 1}
            data-done={step > i + 1 || finished}
            aria-current={step === i + 1 ? 'step' : undefined}
          >
            <span className="administratorStepNumber">
              {step > i + 1 || finished ? <Check size={13} /> : i + 1}
            </span>
            <span>{label}</span>
            {i < 2 && (
              <ArrowRight
                className="administratorStepArrow"
                size={16}
                aria-hidden="true"
              />
            )}
          </li>
        ))}
      </ol>
      {(!account || query.isPending) && !session.error && company && (
        <p role="status">등록 상태를 확인하고 있어요.</p>
      )}
      {(session.error || query.error) && (
        <div role="alert" className="administratorError">
          <p>{session.error?.message || query.error?.message}</p>
          <Button
            variant="outline"
            onClick={() => {
              void session.refetch();
              void query.refetch();
            }}
          >
            다시 확인
          </Button>
        </div>
      )}
      {account && !company && (
        <p role="alert">
          등록할 회사를 찾지 못했어요. 회사에 소속된 계정으로 로그인해 주세요.
        </p>
      )}
      {showError && (
        <p
          id="administrator-invite-error"
          role="alert"
          className="administratorError"
        >
          {error.message}
        </p>
      )}
      <div
        className="administratorStage"
        key={stage}
        data-stage={stage}
        ref={stageContainer}
        role="group"
        tabIndex={-1}
        aria-label={
          busy
            ? '초대 링크를 만들고 있어요'
            : finished
              ? '관리자 등록 완료'
              : '관리자 초대'
        }
        aria-busy={busy}
      >
        {finished ? (
          <section
            className="administratorInviteCard administratorComplete"
            aria-label="관리자 등록 완료"
          >
            <span className="administratorStateIcon">
              <CheckCircle2 size={24} />
            </span>
            <h2>관리자 등록을 마쳤어요</h2>
            <p>이제 관리자와 함께 회사 업무를 시작할 수 있어요.</p>
          </section>
        ) : query.data && !query.data.canInvite ? (
          <p role="status" className="text-sm leading-7">
            최초 관리자 지정은 회사를 만든 임원이 진행해요. 관리자 추가는 기존
            관리자에게 요청해 주세요.
          </p>
        ) : (
          query.data?.canInvite &&
          (stage === 'pending' ? (
            <section className="administratorInviteCard" aria-label="초대 대기">
              <div className="administratorCardHeading">
                <span className="administratorStateIcon">
                  <Send size={21} />
                </span>
                <span className="administratorStatus">초대 대기</span>
              </div>
              <div className="administratorRecipient">
                <h2>초대 수락을 기다리고 있어요</h2>
                <p>{query.data.pendingEmail}</p>
              </div>
              {expiry && !Number.isNaN(expiry.getTime()) && (
                <p className="administratorExpiry">
                  <CalendarClock size={15} aria-hidden="true" />
                  <time dateTime={query.data.expiresAt}>
                    {expiry.toLocaleDateString('ko-KR', {
                      month: 'long',
                      day: 'numeric',
                    })}
                    까지 유효
                  </time>
                </p>
              )}
              <div className="administratorCardActions">
                <Button
                  ref={pendingButton}
                  variant="outline"
                  onClick={editInvitation}
                >
                  초대 링크 다시 만들기
                </Button>
              </div>
            </section>
          ) : stage === 'form' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (busy) return;
                if (pending) {
                  dialogCancelled.current = true;
                  setConfirm('replace');
                } else void createInvitation();
              }}
            >
              <FormField id="administrator-email" label="관리자 이메일">
                <Input
                  id="administrator-email"
                  name="administratorEmail"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={busy}
                  value={email}
                  placeholder="이메일 주소를 입력해 주세요"
                  ref={emailInput}
                  aria-describedby={
                    showError ? 'administrator-invite-error' : undefined
                  }
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(undefined);
                  }}
                />
              </FormField>
              <div className="administratorFormActions">
                {pending && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      focusRequested.current = true;
                      setEditingInvite(false);
                      setError(undefined);
                    }}
                  >
                    취소
                  </Button>
                )}
                <Button
                  ref={submitButton}
                  type="submit"
                  className="administratorSubmit"
                  disabled={busy}
                >
                  <Mail size={16} />
                  {busy
                    ? '만드는 중…'
                    : pending
                      ? '새 링크 만들기'
                      : '초대 링크 만들기'}
                </Button>
              </div>
            </form>
          ) : (
            <section
              className="administratorInviteCard"
              aria-label="초대 링크 전달"
            >
              <div className="administratorCardHeading">
                <span className="administratorStateIcon">
                  <Check size={22} />
                </span>
                <span className="administratorStatus">전달 준비 완료</span>
              </div>
              <div className="administratorRecipient">
                <h2>초대 링크가 준비됐어요</h2>
                <p>{email}</p>
              </div>
              <p className="administratorLinkHint">
                링크를 복사해 관리자에게 전달해 주세요.
              </p>
              <div className="administratorCopyRow">
                <Input
                  aria-label="관리자 초대 링크"
                  ref={linkInput}
                  value={link}
                  readOnly
                  onFocus={(e) => e.target.select()}
                />
                <Button
                  ref={copyButton}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      setNotice('링크를 복사했어요.');
                    } catch {
                      linkInput.current?.focus();
                      linkInput.current?.select();
                      setNotice('링크를 선택했어요. 직접 복사해 주세요.');
                    }
                  }}
                >
                  <Copy size={15} />
                  복사
                </Button>
              </div>
              <p
                className="administratorLinkNote"
                role={notice ? 'status' : undefined}
              >
                {notice || '화면을 나가기 전에 복사해 주세요.'}
              </p>
              {existingAdmin && (
                <div className="administratorCardActions">
                  <Button
                    variant="outline"
                    onClick={() => {
                      dialogCancelled.current = true;
                      setConfirm('next');
                    }}
                  >
                    다른 관리자 초대하기
                  </Button>
                </div>
              )}
            </section>
          ))
        )}
      </div>
      <footer className="administratorFooter">
        <Button asChild variant="outline">
          <Link href="/">홈으로 이동</Link>
        </Button>
      </footer>
      <Dialog
        open={!!confirm && !finished}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
      >
        <DialogContent
          className="administratorConfirm"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            cancelButton.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            focusStage(dialogCancelled.current);
          }}
        >
          <DialogTitle>
            {confirm === 'replace'
              ? '새 초대 링크를 만들까요?'
              : '다른 관리자를 초대할까요?'}
          </DialogTitle>
          <DialogDescription>
            {confirm === 'replace'
              ? '기존 링크는 사용할 수 없어요.'
              : '현재 링크를 먼저 복사해 주세요.'}
          </DialogDescription>
          <DialogFooter>
            <Button
              ref={cancelButton}
              variant="outline"
              onClick={() => setConfirm(null)}
            >
              취소
            </Button>
            <Button
              onClick={() => {
                if (confirm === 'replace') void createInvitation(true);
                else {
                  focusRequested.current = true;
                  dialogCancelled.current = false;
                  setConfirm(null);
                  setLink('');
                  setEmail('');
                  setNotice('');
                  setError(undefined);
                  setEditingInvite(false);
                }
              }}
            >
              {confirm === 'replace' ? '새 링크 만들기' : '다음 초대'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Onboarding>
  );
}
