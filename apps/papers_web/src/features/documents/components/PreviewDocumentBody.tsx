'use client';
import {
  WorkspaceSplit,
  WorkspaceEditorSplit,
  WorkspaceDocumentStage,
  WorkspacePaper,
  WorkspaceChip,
  WorkspacePanel,
} from '@/features/workspace/components/WorkspacePrimitives';
import {
  WorkspaceDocumentToolbar,
  WorkspacePaperMeta,
  WorkspaceDocComment,
} from '@/features/workspace/components/WorkspacePrimitives2';
import { EditorSidebarFrame } from '@/features/editor/components/EditorLayout';

import { UserAvatar } from '@/components/common/UserAvatar';
import { Button } from '@/components/ui';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { blockContent } from '@/features/editor/utils/editorContent';
import { customTemplate } from '@/features/catalog/utils/customTemplates';
import { findTemplate } from '@/features/catalog/utils/templateCatalog';
import { EditorSidebar } from '@/features/editor/components/EditorSidebar';
import { Field } from '@/features/workspace/components/UI';
import { improvementComments } from '@/features/workspace/__fixtures__/fixtures';
import type { PreviewDocumentState } from '../hooks/usePreviewDocument';
export function PreviewDocumentBody(state: PreviewDocumentState) {
  const {
    base,
    space,
    edit,
    params,
    profile,
    custom,
    id,
    doc,
    tab,
    setTab,
    setCandidate,
    comment,
    setComment,
    editorActions,
    setDialog,
    update,
  } = state;
  return (
    <>
      <WorkspaceSplit>
        <WorkspaceEditorSplit>
          <div
            className="split editorSplit"
            style={
              !edit && doc.status === '확정'
                ? { gridTemplateColumns: 'minmax(0,1fr)' }
                : undefined
            }
          >
            <WorkspaceDocumentStage>
              <div className="documentStage">
                {edit && (
                  <WorkspaceDocumentToolbar>
                    <div id="document-toolbar" />
                  </WorkspaceDocumentToolbar>
                )}
                <WorkspacePaper>
                  <article className="paper">
                    {edit ? (
                      <>
                        <WorkspacePaperMeta>
                          <small className="paperMeta">
                            <span>
                              {customTemplate(custom, doc.templateId ?? '')
                                ?.name ||
                                findTemplate(doc.templateId ?? '')?.name ||
                                '템플릿 없음'}
                            </span>
                            11월 30일 월요일 작성 시작
                          </small>
                        </WorkspacePaperMeta>
                        <Field name="제목">
                          <input
                            placeholder="제목 없음"
                            value={doc.title}
                            onChange={(e) => update({ title: e.target.value })}
                          />
                        </Field>
                        <DynamicEditor
                          key={space + '/' + id}
                          body={doc.body}
                          sections={doc.sections}
                          editable
                          toolbar
                          onChange={update}
                          actionsRef={editorActions}
                        />
                      </>
                    ) : (
                      <>
                        <WorkspaceChip>
                          <small className="chip">개선 보고</small>
                        </WorkspaceChip>
                        <h2>{doc.title}</h2>
                        <DynamicEditor
                          key={space + '/' + id}
                          body={doc.body}
                          sections={doc.sections}
                        />
                        {doc.status === '반려' && doc.reason && (
                          <p>반려 사유 · {doc.reason}</p>
                        )}
                      </>
                    )}
                  </article>
                </WorkspacePaper>
              </div>
            </WorkspaceDocumentStage>
            {(edit || doc.status !== '확정') && (
              <WorkspacePanel>
                <EditorSidebarFrame>
                  <aside className={edit ? 'panel writeSidebar' : 'panel'}>
                    {edit ? (
                      <EditorSidebar
                        base={base}
                        space={space}
                        doc={doc}
                        update={update}
                        custom={custom}
                        tab={tab}
                        setTab={setTab}
                        initialPreview={
                          params.tab === '템플릿' && !params.confirm
                            ? 'weekly-report'
                            : ''
                        }
                        applyTemplate={(template) => {
                          setCandidate(template);
                          setDialog('action');
                        }}
                        insertBlock={(name) =>
                          editorActions.current?.insert(blockContent(name))
                        }
                      />
                    ) : (
                      <>
                        <h2>코멘트 {doc.comments.length}</h2>
                        {doc.comments.map((entry, i) => {
                          const comment =
                            typeof entry === 'string'
                              ? ((space === 'demo' &&
                                id === '로딩 시간 최적화 개선 보고'
                                  ? improvementComments.find(
                                      (c) => c.text === entry,
                                    )
                                  : undefined) ?? {
                                  id: 'legacy-' + i,
                                  author: '작성자 미기록',
                                  role: '',
                                  text: entry,
                                })
                              : entry;
                          return (
                            <WorkspaceDocComment key={comment.id}>
                              <div key={comment.id} className="docComment">
                                <UserAvatar name={comment.author} />
                                <div>
                                  <b>
                                    {comment.author}
                                    {comment.role && ' · ' + comment.role}
                                  </b>
                                  <p>{comment.text}</p>
                                </div>
                              </div>
                            </WorkspaceDocComment>
                          );
                        })}
                        <Field name="코멘트">
                          <textarea
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                          />
                        </Field>
                        <Button
                          variant="outline"
                          disabled={!comment.trim()}
                          onClick={() => {
                            if (
                              !update({
                                comments: [
                                  ...doc.comments,
                                  {
                                    id: crypto.randomUUID(),
                                    author: profile.name,
                                    role: '나',
                                    text: comment.trim(),
                                  },
                                ],
                              })
                            )
                              return;
                            setComment('');
                          }}
                        >
                          등록
                        </Button>
                      </>
                    )}
                  </aside>
                </EditorSidebarFrame>
              </WorkspacePanel>
            )}
          </div>
        </WorkspaceEditorSplit>
      </WorkspaceSplit>
    </>
  );
}
