'use client';
import { canManageCompany } from '@/features/company/utils/permissions';

import { FileText, Plus, RefreshCw, Send } from 'lucide-react';
import { Button } from '@/components/ui';

import { ConnectedMembers } from '@/features/members/components/ConnectedMembers';
import { ConnectedCatalog } from '@/features/catalog/components/ConnectedCatalog';
import { api } from '@/lib/api/client';
import { inputClass, statusNames } from '@/features/workspace/utils/fields';
import { useConnectedWorkspace } from '@/features/workspace/hooks/useConnectedWorkspace';
import { ConnectedDocument } from '@/features/documents/components/ConnectedDocument';
import { InviteAccept } from '@/features/auth/components/InviteAccept';

import type { ReactNode } from 'react';
type WorkspaceState = ReturnType<typeof useConnectedWorkspace>;
type WorkspaceViewState = Omit<WorkspaceState, 'account'> & { account: NonNullable<WorkspaceState['account']>; errorBox: ReactNode };
export function ConnectedWorkspaceContent(state: WorkspaceViewState) {
 const { account, refreshContext, docs, templates, blocks, doc, busy, notice, inviteToken, inviteUrl, setInviteUrl, catalogTab, setCatalogTab, preview, setPreview, nextCursor, hasPreviousPage, editorActions, space, company, csrf, canEdit, refreshAccount, run, loadSpace, openDocument, createDocument } = state;
 const { errorBox } = state;
 return (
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
              existingEmail={account.user!.email}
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
);
}
