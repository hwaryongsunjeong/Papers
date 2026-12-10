'use client';
import { PageTitle } from '@/components/common/PageTitle';

import { SkeletonState } from '@/components/common/LoadingState';
import { logout } from '@/features/auth/api/logout';

import { ConnectedWorkspaceSidebar } from './ConnectedWorkspaceSidebar';
import { ConnectedWorkspaceContent } from './ConnectedWorkspaceContent';

import Link from 'next/link';
import { useSession } from '@/features/auth/api/session';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui';
import { ConnectedAuth } from '@/features/auth/components/ConnectedAuth';

import { useConnectedWorkspace } from '@/features/workspace/hooks/useConnectedWorkspace';

import { PageHelp } from '@/features/help/components/PageHelp';

export function ConnectedWorkspace() {
  const session = useSession();
  return (
    <ConnectedWorkspaceSession key={session.account?.user?.id ?? 'anonymous'} />
  );
}
function ConnectedWorkspaceSession() {
  const state = useConnectedWorkspace();
  const {
    account,
    restored,
    hasUnsaved,
    commentBody,
    discardComment,
    setSpaceId,
    doc,
    setDoc,
    error,
    setError,
    busy,
    setDirty,
    signup,
    setSignup,
    inviteToken,
    space,
    company,
    refreshAccount,
    run,
    canLeave,
  } = state;
  const errorBox = error && (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      {error}
    </div>
  );
  if (!account)
    return (
      <main className="mx-auto max-w-xl p-8">
        <PageTitle className="mb-6 text-2xl font-bold">Papers</PageTitle>
        {errorBox}
        <SkeletonState />
        <Button
          disabled={busy}
          onClick={() =>
            run(async () => {
              await refreshAccount();
            })
          }
        >
          다시 연결
        </Button>
      </main>
    );
  if (!account.user)
    return (
      <ConnectedAuth
        signup={signup}
        setSignup={setSignup}
        setError={setError}
        errorBox={errorBox}
        csrf={account.csrfToken}
        busy={busy}
        run={run}
        refreshAccount={refreshAccount}
        inviteToken={inviteToken}
      />
    );
  return (
    <main className="min-h-dvh bg-[#f7f7f9] text-foreground">
      {hasUnsaved && doc && (restored || !space) && (
        <div
          role="status"
          className="m-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm"
        >
          {space
            ? '저장하지 않은 문서 초안을 복원했어요. 서버의 최신 상태와 비교한 뒤 저장해 주세요.'
            : '스페이스 접근 상태가 변경됐어요. 미저장 초안은 이 탭에 보관 중입니다.'}
          <Button
            variant="outline"
            className="ml-3"
            onClick={() => {
              const url = URL.createObjectURL(
                new Blob(
                  [
                    JSON.stringify(
                      {
                        title: doc.title,
                        content: doc.content,
                        comment: commentBody,
                      },
                      null,
                      2,
                    ),
                  ],
                  { type: 'application/json' },
                ),
              );
              const anchor = document.createElement('a');
              anchor.href = url;
              anchor.download = 'papers-unsaved-draft.json';
              anchor.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            초안 내려받기
          </Button>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              if (
                !window.confirm(
                  '이 탭에 보관한 미저장 문서와 코멘트를 버릴까요?',
                )
              )
                return;
              discardComment();
              setDirty(false);
              setDoc(null);
            }}
          >
            보관한 초안 버리기
          </Button>
        </div>
      )}
      <PageHelp />
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-white px-5 py-4">
        <Link
          href="/workspace"
          onClick={(e) => {
            if (!canLeave()) e.preventDefault();
          }}
          className="font-bold"
        >
          Papers
        </Link>
        <Link
          href="/me"
          onClick={(e) => {
            if (!canLeave()) e.preventDefault();
          }}
          className="text-sm hover:underline"
        >
          {account.user.name} · {company?.name}
        </Link>
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => {
            if (!canLeave()) return;
            void run(async () => {
              await logout(account.csrfToken);
              discardComment();
              setDoc(null);
              setSpaceId('');
              setDirty(false);
              await refreshAccount();
            });
          }}
        >
          <LogOut size={16} />
          로그아웃
        </Button>
      </header>
      <div className="mx-auto grid max-w-[1600px] gap-6 p-4 md:grid-cols-[240px_minmax(0,1fr)] md:p-6">
        <ConnectedWorkspaceSidebar
          {...state}
          account={account}
          errorBox={errorBox}
        />
        <ConnectedWorkspaceContent
          {...state}
          account={account}
          errorBox={errorBox}
        />
      </div>
    </main>
  );
}
