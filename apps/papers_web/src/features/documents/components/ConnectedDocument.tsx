import { ConnectedDocumentSidebar } from './ConnectedDocumentSidebar';
import { ServerComments } from './ServerComments';
import { ArrowLeft, Save, Send, Check, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { documentContent } from '@/features/editor/utils/editorContent';
import { inputClass, statusNames } from '@/features/workspace/utils/fields';
import type { ConnectedState } from '@/features/workspace/hooks/useConnectedWorkspace';
export function ConnectedDocument({
  state,
  onBack,
}: {
  state: ConnectedState;
  onBack?: () => void;
}) {
  const {
    account,
    doc,
    setDoc,
    busy,
    dirty,
    setDirty,
    conflict,
    setConflict,
    history,
    editorActions,
    space,
    canEdit,
    run,
    canLeave,
    loadSpace,
    openDocument,
    save,
    transition,
    update,
    discardComment,
  } = state;
  if (!space || !doc || !account?.user) return null;
  return (
    <section className="space-y-4 rounded-xl border bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          disabled={busy}
          onClick={() => {
            if (canLeave()) {
              discardComment();
              setDoc(null);
              setDirty(false);
              setConflict(false);
              onBack?.();
            }
          }}
        >
          <ArrowLeft size={16} />
          목록
        </Button>
        <span className="text-sm">
          {statusNames[doc.status]} · {dirty ? '저장하지 않은 변경' : '저장됨'}
        </span>
        {canEdit && (
          <Button disabled={busy || conflict} onClick={save}>
            <Save size={16} />
            저장
          </Button>
        )}
      </div>
      {conflict && (
        <div role="alert" className="rounded-lg bg-amber-50 p-3 text-sm">
          현재 입력은 유지됩니다. 최신 문서를 불러오면 현재 입력을 버립니다.
          <Button variant="outline" onClick={() => openDocument(doc.id)}>
            최신 문서 불러오기
          </Button>
        </div>
      )}
      <div className="contents">
        <div className="contents">
          <label className="block text-sm">
            문서 제목
            <input
              className={inputClass}
              value={doc.title}
              maxLength={300}
              disabled={!canEdit || busy}
              onChange={(e) => update({ title: e.target.value })}
            />
          </label>
          <DynamicEditor
            actionsRef={editorActions}
            key={doc.id}
            {...documentContent(doc.content.blocks)}
            editable={canEdit && !busy}
            toolbar={canEdit}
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
          <div className="flex flex-wrap gap-3">
            {canEdit && (
              <Button
                disabled={busy || dirty || conflict}
                onClick={() => transition('review-request')}
              >
                <Send size={16} />
                검토 요청
              </Button>
            )}
            {doc.status === 'draft' && canEdit && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm('이 초안을 삭제할까요?')) return;
                  void run(async () => {
                    await state.deleteDocumentMutation({
                      spaceId: space.id,
                      id: doc.id,
                      version: doc.version,
                    });
                    discardComment();
                    setDoc(null);
                    setDirty(false);
                    await loadSpace(space);
                    onBack?.();
                  });
                }}
              >
                초안 삭제
              </Button>
            )}
            {doc.status === 'review' && doc.reviewerId === account.user.id && (
              <>
                <Button disabled={busy} onClick={() => transition('approve')}>
                  <Check size={16} />
                  확정
                </Button>
                <form
                  className="flex min-w-0 flex-wrap gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void transition(
                      'reject',
                      String(new FormData(e.currentTarget).get('reason')),
                    );
                  }}
                >
                  <input
                    name="reason"
                    aria-label="반려 사유"
                    required
                    maxLength={4000}
                    placeholder="반려 사유"
                    className={inputClass}
                  />
                  <Button variant="outline" disabled={busy}>
                    <X size={16} />
                    반려
                  </Button>
                </form>
              </>
            )}
          </div>
          <details>
            <summary className="cursor-pointer text-sm">검토 이력</summary>
            {history.map((h) => (
              <p className="my-2 text-sm" key={h.id}>
                {statusNames[h.fromStatus as keyof typeof statusNames]} →{' '}
                {statusNames[h.toStatus as keyof typeof statusNames]} {h.reason}
              </p>
            ))}
          </details>
          <ServerComments state={state} />
        </div>
        <ConnectedDocumentSidebar state={state} />
      </div>
    </section>
  );
}
