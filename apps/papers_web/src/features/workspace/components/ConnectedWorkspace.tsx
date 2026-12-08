'use client';
import { canManageCompany } from '@/features/company/utils/permissions';

import Link from 'next/link';
import { useSession } from '@/features/auth/api/session';
import { FileText, Plus, LogOut, RefreshCw, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConnectedAuth } from '@/features/auth/components/ConnectedAuth';
import { ConnectedMembers } from '@/features/members/components/ConnectedMembers';
import { ConnectedCatalog } from '@/features/catalog/components/ConnectedCatalog';
import { api } from '@/lib/api/client';
import { inputClass, statusNames } from '@/features/workspace/model/fields';
import { useConnectedWorkspace } from '@/features/workspace/model/useConnectedWorkspace';
import { ConnectedDocument } from '@/features/documents/components/ConnectedDocument';
import { InviteAccept } from '@/features/auth/components/InviteAccept';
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
    refreshContext,
    spaceId,
    setSpaceId,
    docs,
    templates,
    blocks,
    doc,
    setDoc,
    error,
    setError,
    busy,
    notice,
    setNotice,
    setDirty,
    signup,
    setSignup,
    inviteToken,
    inviteUrl,
    setInviteUrl,
    catalogTab,
    setCatalogTab,
    preview,
    setPreview,
    nextCursor,
    hasPreviousPage,
    editorActions,
    space,
    company,
    csrf,
    canEdit,
    refreshAccount,
    run,
    canLeave,
    loadSpace,
    selectSpace,
    openDocument,
    createDocument,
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
        <h1 className="mb-6 text-2xl font-bold">Papers</h1>
        {errorBox}
        <p className="my-4" role="status">
          계정 정보를 불러오고 있어요.
        </p>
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
              await api('identity', '/auth/logout', { method: 'POST', csrf });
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
        <section className="min-w-0 space-y-5">
          {errorBox}
          {notice && (
            <p
              role="status"
              className="rounded-xl bg-green-50 p-3 text-sm text-green-800"
            >
              {notice}
            </p>
          )}
          {inviteToken && (
            <InviteAccept
              token={inviteToken}
              csrf={csrf!}
              busy={busy}
              run={run}
              done={refreshAccount}
              existingEmail={account.user.email}
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-bold">
              {space?.name ?? '회사의 스페이스를 선택해 주세요'}
            </h1>
            {space && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => run(refreshContext)}
              >
                <RefreshCw size={14} />
                목록 새로고침
              </Button>
            )}
          </div>
          {canManageCompany(company) && (
            <form
              className="grid gap-3 rounded-xl border bg-white p-4 md:grid-cols-4"
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                void run(async () => {
                  const result = await api<{ token: string }>(
                    'identity',
                    `/companies/${company.id}/invites`,
                    {
                      method: 'POST',
                      csrf,
                      body: {
                        email: data.get('email'),
                        role: data.get('role'),
                        teamName: data.get('team') || undefined,
                        spaceIds: space ? [space.id] : [],
                      },
                    },
                  );
                  setInviteUrl(
                    window.location.origin +
                      '/workspace#invite=' +
                      encodeURIComponent(result.token),
                  );
                });
              }}
            >
              <label className="text-sm">
                초대 이메일
                <input
                  name="email"
                  required
                  type="email"
                  className={inputClass}
                />
              </label>
              <label className="text-sm">
                역할
                <select name="role" className={inputClass}>
                  <option value="member">팀원</option>
                  <option value="leader">팀장</option>
                  <option value="executive">임원</option>
                </select>
              </label>
              <label className="text-sm">
                팀<input name="team" maxLength={120} className={inputClass} />
              </label>
              <Button className="self-end" disabled={busy}>
                <Send size={14} />
                초대 링크 만들기
              </Button>
              {inviteUrl && (
                <div className="col-span-full break-all rounded-lg bg-muted p-3 text-sm">
                  메일은 발송되지 않습니다. 초대받은 사람에게 링크를 전달해
                  주세요.<p className="mt-2 select-all">{inviteUrl}</p>
                </div>
              )}
            </form>
          )}
          {company && (
            <ConnectedMembers
              account={account}
              companyId={company.id}
              onChanged={refreshAccount}
            />
          )}
          {space && space.role !== 'admin' && !doc && (
            <>
              <div className="flex justify-between">
                <h2 className="font-semibold">내가 참여한 문서</h2>
                <Button disabled={busy} onClick={() => createDocument()}>
                  <Plus size={16} />새 문서
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {docs.map((item) => (
                  <button
                    key={item.id}
                    disabled={busy}
                    onClick={() => openDocument(item.id)}
                    className="min-w-0 rounded-xl border bg-white p-5 text-left hover:border-primary"
                  >
                    <FileText size={18} />
                    <strong className="my-2 block [overflow-wrap:anywhere]">
                      {item.title || '제목 없음'}
                    </strong>
                    <span className="text-xs text-muted-foreground">
                      {statusNames[item.status]}
                    </span>
                  </button>
                ))}
              </div>
              {!docs.length && (
                <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                  아직 참여한 문서가 없어요. 새 문서나 템플릿으로 시작해 보세요.
                </p>
              )}
              {hasPreviousPage && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => run(() => loadSpace(space, null))}
                >
                  처음 문서
                </Button>
              )}
              {nextCursor && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => run(() => loadSpace(space, nextCursor))}
                >
                  다음 문서
                </Button>
              )}
            </>
          )}
          <ConnectedDocument key={doc?.id} state={state} />
          {space && (
            <ConnectedCatalog
              state={state}
              catalogTab={catalogTab}
              setCatalogTab={setCatalogTab}
              templates={templates}
              blocks={blocks}
              preview={preview}
              setPreview={setPreview}
              busy={busy}
              isAdmin={canManageCompany(space)}
              canEdit={canEdit}
              createDocument={createDocument}
              insertBlock={(blocks) => editorActions.current?.insert(blocks)}
            />
          )}
        </section>
      </div>
    </main>
  );
}
