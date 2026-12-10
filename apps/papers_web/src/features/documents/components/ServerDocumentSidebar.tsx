'use client';
import { WorkspacePanel } from '@/features/workspace/components/WorkspacePrimitives';
import {
  EditorSidebarFrame,
  EditorSidebarContent,
} from '@/features/editor/components/EditorLayout';

import { documentContent } from '@/features/editor/utils/editorContent';
import { Tabs } from '@/features/workspace/components/UI';
import { ServerLibraryPanel } from './ServerLibraryPanel';
import { ServerPeopleField } from './ServerPeopleField';
import type { ServerEditorState } from '../hooks/useServerDocumentEditor';
export function ServerDocumentSidebar(model: ServerEditorState) {
  const {
    state,
    doc,
    busy,
    update,
    editorActions,
    name,
    others,
    tab,
    setTab,
    removeDraft,
  } = model;
  return (
    <WorkspacePanel>
      <EditorSidebarFrame>
        <aside className="panel writeSidebar">
          <Tabs
            items={['문서 정보', '템플릿', '블록']}
            value={tab}
            onChange={setTab}
          >
            <EditorSidebarContent>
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
                        className="justify-self-start self-start border-0 bg-transparent text-muted-foreground text-caption underline cursor-pointer"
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
            </EditorSidebarContent>
          </Tabs>
        </aside>
      </EditorSidebarFrame>
    </WorkspacePanel>
  );
}
