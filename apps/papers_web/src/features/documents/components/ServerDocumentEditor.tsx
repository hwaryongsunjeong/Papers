'use client';
import { useState } from 'react';
import { ArrowRight, Check, ChevronLeft, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { documentContent } from '@/features/editor/model/editorContent';
import { Tabs } from '@/features/workspace/components/UI';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import type { ConnectedState } from '@/features/workspace/model/useConnectedWorkspace';
import { api, type ServerDocument } from '@/lib/api/client';
import { ServerComments } from './ServerComments';
import { ServerLibraryPanel } from './ServerLibraryPanel';
import { ServerPeopleField } from './ServerPeopleField';
import '@/styles/doc-view.css';
import '@/styles/server-document.css';

const statusLabel: Record<ServerDocument['status'], string> = {
  draft: '작성 중',
  review: '검토대기',
  approved: '확정',
  rejected: '반려',
};
const viewStatus = { ...statusLabel, draft: '작성한 문서' };

function startedAt(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return (
    new Intl.DateTimeFormat('ko-KR', {
      month: 'long',
      day: 'numeric',
      weekday: 'long',
      timeZone: 'Asia/Seoul',
    }).format(date) + ' 작성 시작'
  );
}

/** Real documents in the designed editor: writing for the author, reading for others. */
export function ServerDocumentEditor({
  state,
  onBack,
}: {
  state: ConnectedState;
  onBack: () => void;
}) {
  const {
    account,
    members,
    doc,
    setDoc,
    busy,
    dirty,
    setDirty,
    conflict,
    setConflict,
    comments,
    history,
    editorActions,
    space,
    csrf,
    canEdit,
    run,
    canLeave,
    loadSpace,
    openDocument,
    save,
    transition,
    update,
    replyTo,
    commentBody,
    uncertainComment,
    discardComment,
  } = state;
  const [tab, setTab] = useState('문서 정보');
  const [dialog, setDialog] = useState<'request' | 'approve' | 'reject' | null>(
    null,
  );
  const [reason, setReason] = useState('');
  // The typed reason survives a failed request; it is dropped once the document
  // leaves review or the reviewer cancels.
  if (reason && doc && doc.status !== 'review') setReason('');
  if (!space || !doc || !account?.user) return null;

  const name = (id: string) =>
    id === account.user!.id
      ? account.user!.name
      : (members.find((m) => m.id === id)?.name ?? '구성원');
  // Same rule as the Document API: the assigned reviewer who still leads here.
  const reviewing =
    doc.status === 'review' &&
    doc.reviewerId === account.user.id &&
    space.role === 'leader';
  const templateName =
    state.templates.find((t) => t.id === doc.templateId)?.name ?? '템플릿 없음';
  const others = members.filter(
    (m) => m.status === 'active' && m.id !== account.user!.id,
  );
  const showThread =
    !!comments.length ||
    !!doc.currentReason ||
    !!replyTo ||
    !!commentBody ||
    !!uncertainComment;

  function leave() {
    if (!canLeave()) return;
    discardComment();
    setDoc(null);
    setDirty(false);
    setConflict(false);
    onBack();
  }
  function removeDraft() {
    if (!window.confirm('이 초안을 삭제할까요?')) return;
    void run(async () => {
      await api('document', `/spaces/${space!.id}/documents/${doc!.id}`, {
        method: 'DELETE',
        csrf,
        body: { version: doc!.version },
      });
      discardComment();
      setDoc(null);
      setDirty(false);
      await loadSpace(space!);
      onBack();
    });
  }
  const back = (className: string) => (
    <button
      type="button"
      className={className}
      aria-label="목록"
      disabled={busy}
      onClick={leave}
    >
      <ChevronLeft size={18} />
    </button>
  );
  const conflictNotice = conflict && (
    <div className="writeSaveError" role="alert">
      현재 입력은 유지됩니다. 최신 문서를 불러오면 현재 입력을 버립니다.
      <Button variant="outline" onClick={() => openDocument(doc.id)}>
        최신 문서 불러오기
      </Button>
    </div>
  );
  const reviewHistory = !!history.length && (
    <details className="serverHistory">
      <summary>검토 이력</summary>
      {history.map((h) => (
        <p key={h.id}>
          {statusLabel[h.fromStatus as ServerDocument['status']]} →{' '}
          {statusLabel[h.toStatus as ServerDocument['status']]} {h.reason}
        </p>
      ))}
    </details>
  );
  const dialogs = (
    <WorkspaceDialog
      className="sm:max-w-[480px]"
      title={
        dialog === 'request'
          ? '검토를 요청할까요?'
          : dialog === 'approve'
            ? '문서를 확정할까요?'
            : '문서를 반려할까요?'
      }
      open={!!dialog}
      onOpenChange={() => setDialog(null)}
    >
      {dialog === 'request' && (
        <p>{name(doc.reviewerId ?? '')} 님에게 검토를 요청해요.</p>
      )}
      {dialog === 'approve' && (
        <p>‘{doc.title || '제목 없음'}’ 문서를 확정 상태로 변경해요.</p>
      )}
      {dialog === 'reject' && (
        <label className="field">
          반려 사유
          <textarea
            required
            maxLength={4000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
      )}
      <div className="actions">
        <Button
          variant="outline"
          onClick={() => {
            setReason('');
            setDialog(null);
          }}
        >
          취소
        </Button>
        <Button
          disabled={busy || (dialog === 'reject' && !reason.trim())}
          onClick={() => {
            const action = dialog;
            setDialog(null);
            if (action === 'request') void transition('review-request');
            else if (action === 'approve') void transition('approve');
            else void transition('reject', reason.trim());
          }}
        >
          {dialog === 'request'
            ? '검토 요청'
            : dialog === 'approve'
              ? '확정하기'
              : '반려하기'}
        </Button>
      </div>
    </WorkspaceDialog>
  );

  if (!canEdit)
    return (
      <>
        <header className="docViewHeader">
          {back('docViewBack')}
          <nav className="docViewBreadcrumb" aria-label="문서 위치">
            <span>보드</span>
            <span>/</span>
            <strong>{doc.title || '제목 없음'}</strong>
          </nav>
          <span className="docViewStatus" data-status={viewStatus[doc.status]}>
            {statusLabel[doc.status]}
          </span>
          <span className="docViewMetadata">
            {name(doc.authorId)} 작성
            {doc.reviewerId && ` · 리뷰어 ${name(doc.reviewerId)}`}
          </span>
          <div className="docViewHeaderActions">
            {reviewing ? (
              <>
                <Button
                  variant="outline"
                  className="docRejectButton"
                  disabled={busy}
                  onClick={() => setDialog('reject')}
                >
                  반려
                </Button>
                <Button disabled={busy} onClick={() => setDialog('approve')}>
                  확정
                </Button>
              </>
            ) : (
              <span className="docViewStateNote">
                {doc.status === 'approved'
                  ? '확정된 문서예요'
                  : doc.status === 'review'
                    ? '검토를 기다리고 있어요'
                    : '작성 중인 문서예요'}
              </span>
            )}
          </div>
        </header>
        {conflictNotice}
        <div className="editorSplit docViewLayout">
          <div className="documentStage docViewStage">
            <article className="paper docViewPaper">
              <span className="docViewType">{templateName}</span>
              <h2>{doc.title || '제목 없음'}</h2>
              <DynamicEditor
                key={doc.id + '/' + doc.version}
                {...documentContent(doc.content.blocks)}
              />
            </article>
            {reviewHistory}
          </div>
          <aside className="panel serverViewComments">
            <ServerComments state={state} />
          </aside>
        </div>
        {dialogs}
      </>
    );

  return (
    <>
      <div className="actions editorActions">
        {back('writeBack')}
        <div className="writeBreadcrumb">
          <span>보드</span>
          <span>/</span>
          <strong>{doc.title || '새 보고서'}</strong>
        </div>
        <span className="writeStatus">{statusLabel[doc.status]}</span>
        <div className="writeHeaderActions">
          <span className="writeSaveStatus" role="status">
            {busy ? (
              <>
                <LoaderCircle size={13} className="animate-spin" />
                처리 중…
              </>
            ) : dirty ? (
              '저장하지 않은 변경'
            ) : (
              <>
                <Check size={13} />
                저장됨
              </>
            )}
          </span>
          <Button variant="outline" disabled={busy || conflict} onClick={save}>
            저장
          </Button>
          <Button
            title={
              !doc.reviewerId
                ? '리뷰어로 팀장을 지정해 주세요'
                : dirty
                  ? '먼저 저장해 주세요'
                  : undefined
            }
            disabled={busy || dirty || conflict || !doc.reviewerId}
            onClick={() => setDialog('request')}
          >
            검토 요청
            <ArrowRight size={15} />
          </Button>
        </div>
      </div>
      {conflictNotice}
      <div className="split editorSplit">
        <div className="documentStage">
          <div id="document-toolbar" />
          <article className="paper">
            <small className="paperMeta">
              <span>{templateName}</span>
              {startedAt(doc.createdAt)}
            </small>
            <label className="field">
              <span className="sr-only">문서 제목</span>
              <input
                aria-label="문서 제목"
                placeholder="제목 없음"
                value={doc.title}
                maxLength={300}
                disabled={busy}
                onChange={(e) => update({ title: e.target.value })}
              />
            </label>
            <DynamicEditor
              actionsRef={editorActions}
              key={doc.id}
              {...documentContent(doc.content.blocks)}
              editable={!busy}
              toolbar
              onChange={(change) => {
                update({
                  content: {
                    schemaVersion: 1,
                    blocks: change.sections?.flatMap((s) => s.blocks) ?? [],
                  },
                  body: change.body,
                });
                return true;
              }}
            />
          </article>
          {reviewHistory}
          {showThread && (
            <div className="serverThreadCard">
              <ServerComments state={state} />
            </div>
          )}
        </div>
        <aside className="panel writeSidebar">
          <Tabs
            items={['문서 정보', '템플릿', '블록']}
            value={tab}
            onChange={setTab}
          >
            <div className="writeSidebarContent" data-tab={tab}>
              {tab === '문서 정보' ? (
                <>
                  <ServerPeopleField
                    kind="reviewer"
                    choices={others.filter((m) => m.role === 'leader')}
                    selected={doc.reviewerId ? [doc.reviewerId] : []}
                    names={name}
                    disabled={busy}
                    onChange={([id]) => update({ reviewerId: id ?? null })}
                  />
                  <ServerPeopleField
                    kind="cc"
                    choices={others.filter((m) => m.role !== 'admin')}
                    selected={doc.referenceIds}
                    names={name}
                    disabled={busy}
                    onChange={(ids) => update({ referenceIds: ids })}
                  />
                  {doc.status === 'draft' && (
                    <button
                      type="button"
                      className="serverDeleteDraft"
                      disabled={busy}
                      onClick={removeDraft}
                    >
                      초안 삭제
                    </button>
                  )}
                </>
              ) : (
                <ServerLibraryPanel
                  key={tab}
                  kind={tab as '템플릿' | '블록'}
                  items={tab === '템플릿' ? state.templates : state.blocks}
                  appliedId={doc.templateId}
                  disabled={busy}
                  onApply={(item) =>
                    update({
                      content: structuredClone(item.content),
                      body: documentContent(item.content.blocks).body,
                    })
                  }
                  onInsert={(item) =>
                    editorActions.current?.insert(
                      structuredClone(item.content.blocks),
                    )
                  }
                />
              )}
            </div>
          </Tabs>
        </aside>
      </div>
      {dialogs}
    </>
  );
}
