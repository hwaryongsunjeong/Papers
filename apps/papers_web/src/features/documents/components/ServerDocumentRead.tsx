'use client';
import { WorkspacePanel } from '@/features/workspace/components/WorkspacePrimitives';

import {
  DocumentReadHeader,
  DocumentBreadcrumb,
  DocumentStatus,
  DocumentMetadata,
  DocumentHeaderActions,
  DocumentReadLayout,
  DocumentReadStage,
  DocumentReadPaper,
  DocumentTypeBadge,
} from './DocumentReadLayout';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { documentContent } from '@/features/editor/utils/editorContent';
import { ServerComments } from './ServerComments';
import { statusLabel, viewStatus } from '../utils/serverDocument';
import type { ServerEditorState } from '../hooks/useServerDocumentEditor';
import {
  ServerDocumentConflict,
  ServerDocumentHistory,
} from './ServerDocumentNotices';
import { ServerDocumentDialog } from './ServerDocumentDialog';

export function ServerDocumentRead(model: ServerEditorState) {
  const { state, doc, busy, name, reviewing, templateName, setDialog, leave } =
    model;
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
  return (
    <>
      <DocumentReadHeader>
        {back(
          'grid place-items-center shrink-0 size-10 rounded-xl bg-muted hover:bg-border max-[681px]:size-9',
        )}
        <DocumentBreadcrumb aria-label="문서 위치">
          <span>보드</span>
          <span>/</span>
          <strong>{doc.title || '제목 없음'}</strong>
        </DocumentBreadcrumb>
        <DocumentStatus data-status={viewStatus[doc.status]}>
          {statusLabel[doc.status]}
        </DocumentStatus>
        <DocumentMetadata>
          {name(doc.authorId)} 작성
          {doc.reviewerId && ` · 리뷰어 ${name(doc.reviewerId)}`}
        </DocumentMetadata>
        <DocumentHeaderActions>
          {reviewing ? (
            <>
              <Button
                variant="outline"
                className="text-destructive border-[#f5b995] bg-white hover:bg-(--pb-rejected-bg)"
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
            <span className="text-caption text-muted-foreground max-[681px]:text-xs">
              {doc.status === 'approved'
                ? '확정된 문서예요'
                : doc.status === 'review'
                  ? '검토를 기다리고 있어요'
                  : '작성 중인 문서예요'}
            </span>
          )}
        </DocumentHeaderActions>
      </DocumentReadHeader>
      <ServerDocumentConflict {...model} />
      <DocumentReadLayout
        className="editorSplit"
        hasSidebar={doc.status !== 'approved'}
      >
        <DocumentReadStage className="documentStage">
          <DocumentReadPaper data-document-paper="read" className="paper">
            <DocumentTypeBadge>{templateName}</DocumentTypeBadge>
            <h2>{doc.title || '제목 없음'}</h2>
            <DynamicEditor
              key={doc.id + '/' + doc.version}
              {...documentContent(doc.content.blocks)}
            />
          </DocumentReadPaper>
          <ServerDocumentHistory {...model} />
        </DocumentReadStage>
        {doc.status !== 'approved' && (
          <WorkspacePanel>
            <aside
              data-document-comments
              className="panel overflow-y-auto [&>section]:border-t-0 [&>section]:pt-0 [&_article]:border [&_article]:border-border [&_textarea]:w-full [&_textarea]:min-h-24 [&_textarea]:p-3 [&_textarea]:border [&_textarea]:border-border [&_textarea]:rounded-xl"
            >
              <ServerComments state={state} />
            </aside>
          </WorkspacePanel>
        )}
      </DocumentReadLayout>
      <ServerDocumentDialog {...model} />
    </>
  );
}
