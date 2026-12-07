import { useState } from 'react';
import { ServerComments } from './ServerComments';
import { Tabs } from '@/features/workspace/components/UI';
import { TemplateThumbnail } from '@/features/catalog/components/TemplateThumbnail';
import { ArrowLeft, Save, Send, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { documentContent } from '@/features/editor/model/editorContent';
import { api } from '@/lib/api/client';
import { inputClass, statusNames } from '@/features/workspace/model/fields';
import type { ConnectedState } from '@/features/workspace/model/useConnectedWorkspace';
export function ConnectedDocument({
  state,
  onBack,
}: {
  state: ConnectedState;
  onBack?: () => void;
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
    discardComment,
  } = state;
  const [sidebar, setSidebar] = useState('문서 정보');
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
                    await api(
                      'document',
                      `/spaces/${space.id}/documents/${doc.id}`,
                      {
                        method: 'DELETE',
                        csrf,
                        body: { version: doc.version },
                      },
                    );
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
        <aside className="contents">
          <Tabs
            items={['문서 정보', '템플릿', '블록']}
            value={sidebar}
            onChange={setSidebar}
          >
            {sidebar === '문서 정보' ? (
              <div className="grid gap-5">
                {' '}
                <label className="block text-sm">
                  리뷰어
                  <select
                    className={inputClass}
                    value={doc.reviewerId ?? ''}
                    disabled={!canEdit || busy}
                    onChange={(e) =>
                      update({ reviewerId: e.target.value || null })
                    }
                  >
                    <option value="">팀장을 선택해 주세요</option>
                    {members
                      .filter(
                        (m) =>
                          m.role === 'leader' &&
                          m.status === 'active' &&
                          m.id !== account.user!.id,
                      )
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                  </select>
                </label>
                {canEdit && (
                  <fieldset>
                    <legend className="mb-2 text-sm">참조자</legend>
                    <div className="flex flex-wrap gap-3">
                      {members
                        .filter(
                          (m) =>
                            m.role !== 'admin' &&
                            m.status === 'active' &&
                            m.id !== account.user!.id,
                        )
                        .map((m) => (
                          <label key={m.id} className="flex gap-2 text-sm">
                            <input
                              type="checkbox"
                              disabled={busy}
                              checked={doc.referenceIds.includes(m.id)}
                              onChange={(e) =>
                                update({
                                  referenceIds: e.target.checked
                                    ? [...doc.referenceIds, m.id]
                                    : doc.referenceIds.filter(
                                        (id) => id !== m.id,
                                      ),
                                })
                              }
                            />
                            {m.name}
                          </label>
                        ))}
                    </div>
                  </fieldset>
                )}
              </div>
            ) : (
              <div className="grid gap-4">
                {(sidebar === '템플릿' ? state.templates : state.blocks).map(
                  (item) => (
                    <article
                      key={item.id}
                      className="overflow-hidden rounded-xl border bg-white"
                    >
                      <div
                        className="h-32 overflow-hidden bg-muted p-3"
                        aria-hidden
                      >
                        <TemplateThumbnail
                          tone="#7a1f2e"
                          name={item.name}
                          content={documentContent(item.content.blocks)}
                        />
                      </div>
                      <div className="p-3">
                        <h3 className="font-semibold text-sm">{item.name}</h3>
                        <p className="my-2 text-xs text-muted-foreground">
                          {item.description}
                        </p>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!canEdit || busy}
                          onClick={() => {
                            if (sidebar === '템플릿') {
                              if (
                                window.confirm(
                                  '현재 본문을 이 템플릿으로 바꿀까요? 저장 버튼을 누르기 전에는 서버 원문이 바뀌지 않아요.',
                                )
                              )
                                update({
                                  content: structuredClone(item.content),
                                  body: documentContent(item.content.blocks)
                                    .body,
                                });
                            } else
                              editorActions.current?.insert(
                                structuredClone(item.content.blocks),
                              );
                          }}
                        >
                          {sidebar === '템플릿'
                            ? '본문에 적용'
                            : '커서 위치에 삽입'}
                        </Button>
                      </div>
                    </article>
                  ),
                )}
              </div>
            )}
          </Tabs>
        </aside>
      </div>
    </section>
  );
}
