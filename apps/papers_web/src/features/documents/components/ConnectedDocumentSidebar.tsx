import { useState } from 'react';
import { Tabs } from '@/features/workspace/components/UI';
import { TemplateThumbnail } from '@/features/catalog/components/TemplateThumbnail';
import { Button } from '@/components/ui';
import { documentContent } from '@/features/editor/utils/editorContent';
import { inputClass } from '@/features/workspace/utils/fields';
import type { ConnectedState } from '@/features/workspace/hooks/useConnectedWorkspace';
export function ConnectedDocumentSidebar({ state }: { state: ConnectedState }) {
 const { account, members, doc, busy, canEdit, update, editorActions } = state;
 const [sidebar, setSidebar] = useState('문서 정보');
 if (!doc || !account?.user) return null;
 return (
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
 );
}
