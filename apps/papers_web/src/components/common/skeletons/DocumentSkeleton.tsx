import {
  DocumentReadHeader,
  DocumentBreadcrumb,
  DocumentHeaderActions,
  DocumentMetadata,
  DocumentReadLayout,
  DocumentReadStage,
  DocumentReadPaper,
} from '@/features/documents/components/DocumentReadLayout';
import {
  WorkspaceEditorSplit,
  WorkspaceDocumentStage,
  WorkspacePaper,
} from '@/features/workspace/components/WorkspacePrimitives';
import { WorkspaceDocumentToolbar } from '@/features/workspace/components/WorkspacePrimitives2';
import { Shape, TextLines } from './Primitives';
export function EditorBodySkeleton() {
  return (
    <div
      className="space-y-8 py-4"
      role="status"
      aria-label="문서 본문 로딩"
      aria-busy="true"
    >
      <div aria-hidden className="space-y-8 motion-safe:animate-pulse">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-4">
            <Shape className="h-6 w-28" />
            <TextLines lines={i === 1 ? 4 : 2} />
          </div>
        ))}
      </div>
    </div>
  );
}
export function DocumentSkeleton({
  editing = false,
  sidebar = true,
}: {
  editing?: boolean;
  sidebar?: boolean;
}) {
  const paper = (
    <>
      <Shape className="h-6 w-24" />
      <Shape className="my-[18px] h-[38px] w-3/4" />
      <EditorBodySkeleton />
    </>
  );
  return (
    <>
      <DocumentReadHeader>
        <Shape className="size-9" />
        <DocumentBreadcrumb>
          <Shape className="h-5 w-72" />
        </DocumentBreadcrumb>
        <Shape className="h-9 w-14" />
        <DocumentMetadata>
          <Shape className="h-4 w-28" />
        </DocumentMetadata>
        <DocumentHeaderActions>
          <Shape className="h-9 w-16" />
        </DocumentHeaderActions>
      </DocumentReadHeader>
      {editing ? (
        <WorkspaceEditorSplit>
          <div className="editorSplit grid">
            <WorkspaceDocumentStage>
              <div className="documentStage">
                <WorkspaceDocumentToolbar>
                  <div className="flex flex-wrap gap-2 p-3">
                    {Array.from({ length: 10 }, (_, i) => (
                      <Shape key={i} className="size-8" />
                    ))}
                  </div>
                </WorkspaceDocumentToolbar>
                <WorkspacePaper>
                  <article className="paper">{paper}</article>
                </WorkspacePaper>
              </div>
            </WorkspaceDocumentStage>
            <aside className="space-y-6 p-5">
              <Shape className="h-9" />
              <TextLines lines={5} />
              <Shape className="h-36" />
            </aside>
          </div>
        </WorkspaceEditorSplit>
      ) : (
        <DocumentReadLayout hasSidebar={sidebar}>
          <DocumentReadStage>
            <DocumentReadPaper>{paper}</DocumentReadPaper>
          </DocumentReadStage>
          {sidebar && (
            <aside className="space-y-6 border-l border-border/60 p-6">
              <Shape className="h-6 w-24" />
              <Shape className="h-4 w-40" />
            </aside>
          )}
        </DocumentReadLayout>
      )}
    </>
  );
}
