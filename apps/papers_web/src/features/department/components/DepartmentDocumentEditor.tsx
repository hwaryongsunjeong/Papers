'use client';
import { useRef, useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import type { EditorActions } from '@/features/editor/components/RichEditor';
import { EditorSidebar } from '@/features/editor/components/EditorSidebar';
import { EditorSidebarFrame } from '@/features/editor/components/EditorLayout';
import {
  WorkspaceSplit,
  WorkspaceEditorSplit,
  WorkspaceDocumentStage,
  WorkspacePaper,
  WorkspacePanel,
} from '@/features/workspace/components/WorkspacePrimitives';
import {
  WorkspaceDocumentToolbar,
  WorkspacePaperMeta,
} from '@/features/workspace/components/WorkspacePrimitives2';
import { Field } from '@/features/workspace/components/UI';
import { blockContent } from '@/features/editor/utils/editorContent';
import { useCustomTemplates } from '@/features/catalog/hooks/useCustomTemplates';
import {
  libraryContent,
  customTemplate,
} from '@/features/catalog/utils/customTemplates';
import { findTemplate } from '@/features/catalog/utils/templateCatalog';
import type { Doc } from '@/features/documents/utils/document';
import type { useDepartmentViewer } from '../hooks/useDepartmentViewer';

export function DepartmentDocumentEditor({
  model,
}: {
  model: ReturnType<typeof useDepartmentViewer>;
}) {
  const actions = useRef<EditorActions | null>(null);
  const [tab, setTab] = useState('개요');
  const [candidate, setCandidate] = useState('');
  const [custom] = useCustomTemplates(model.doc?.department ?? 'service');
  const doc = model.doc;
  if (!doc) return null;
  const editorDoc: Doc = {
    ...doc,
    title: model.title,
    ...model.content,
    priority: doc.priority ?? '보통',
    reviewer: doc.reviewer ?? '',
    cc: doc.cc ?? [],
    comments: [],
  };
  const name =
    customTemplate(custom, doc.templateId ?? '')?.name ||
    findTemplate(doc.templateId ?? '')?.name ||
    '템플릿 없음';
  return (
    <>
      <WorkspaceSplit>
        <WorkspaceEditorSplit>
          <div className="split editorSplit">
            <WorkspaceDocumentStage>
              <div className="documentStage">
                <WorkspaceDocumentToolbar>
                  <div id="document-toolbar" />
                </WorkspaceDocumentToolbar>
                <WorkspacePaper>
                  <article className="paper">
                    <WorkspacePaperMeta>
                      <small className="paperMeta">
                        <span>{name}</span>
                        {doc.author}
                      </small>
                    </WorkspacePaperMeta>
                    <Field name="제목">
                      <input
                        placeholder="제목 없음"
                        value={model.title}
                        onChange={(e) => model.setTitle(e.target.value)}
                      />
                    </Field>
                    <DynamicEditor
                      body={model.content.body}
                      sections={model.content.sections}
                      editable
                      toolbar
                      onChange={model.setContent}
                      actionsRef={actions}
                    />
                  </article>
                </WorkspacePaper>
              </div>
            </WorkspaceDocumentStage>
            <WorkspacePanel>
              <EditorSidebarFrame>
                <aside
                  className="panel writeSidebar"
                  aria-label="문서 작성 도구"
                >
                  <EditorSidebar
                    overviewLabel="개요"
                    base={`/spaces/${doc.department}`}
                    space={doc.department}
                    doc={editorDoc}
                    update={model.updateProperties}
                    custom={custom}
                    tab={tab}
                    setTab={setTab}
                    applyTemplate={setCandidate}
                    insertBlock={(name) =>
                      actions.current?.insert(blockContent(name))
                    }
                  />
                </aside>
              </EditorSidebarFrame>
            </WorkspacePanel>
          </div>
        </WorkspaceEditorSplit>
      </WorkspaceSplit>
      <Dialog
        open={!!candidate}
        onOpenChange={(open) => {
          if (!open) setCandidate('');
        }}
      >
        <DialogContent className="rounded-xl">
          <DialogHeader>
            <DialogTitle>템플릿을 적용할까요?</DialogTitle>
            <DialogDescription>
              현재 본문을 선택한 양식으로 바꿉니다. 제목과 문서 정보는
              유지됩니다.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCandidate('')}>
              취소
            </Button>
            <Button
              onClick={() => {
                if (
                  model.applyTemplate(
                    candidate,
                    libraryContent(candidate, custom),
                  )
                )
                  setCandidate('');
              }}
            >
              적용
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
