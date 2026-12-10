'use client';

import {
  DocumentReadLayout,
  DocumentReadStage,
  DocumentReadPaper,
  DocumentTypeBadge,
  DocumentToast,
} from './DocumentReadLayout';
import { Workspace } from '@/features/workspace/components/UI';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { DocumentComments } from '@/features/documents/components/DocumentComments';
import { DocumentReviewDialog } from '@/features/documents/components/DocumentReviewDialog';
import { useDocumentView } from '../hooks/useDocumentView';
import { DocumentViewHeader } from './DocumentViewHeader';
export function DocumentView(props: Parameters<typeof useDocumentView>[0]) {
  const state = useDocumentView(props);
  const {
    base,
    space,
    id,
    titleId,
    sample,
    doc,
    setDoc,
    author,
    reviewer,
    dialog,
    reason,
    setReason,
    error,
    setError,
    message,
    backRef,
    rejectRef,
    approveRef,
    lastActionRef,
    documentType,
    sections,
    close,
    commit,
  } = state;
  return (
    <Workspace title="문서 열람" space={space}>
      <DocumentViewHeader {...state} />
      <DocumentReadLayout
        className="editorSplit"
        hasSidebar={doc.status !== '확정'}
      >
        <DocumentReadStage className="documentStage">
          <DocumentReadPaper
            className="paper"
            data-document-paper="read"
            aria-labelledby={titleId}
            data-sample={sample}
            data-annotations={sample && !doc.sections?.length}
          >
            <DocumentTypeBadge data-type={documentType}>
              {documentType}
            </DocumentTypeBadge>
            <h2 id={titleId}>{doc.title || '제목 없음'}</h2>
            <DynamicEditor
              key={space + '/' + id}
              body={doc.body}
              sections={sections}
            />
          </DocumentReadPaper>
        </DocumentReadStage>
        {doc.status !== '확정' && (
          <DocumentComments
            doc={doc}
            space={space}
            id={id}
            reviewer={reviewer}
            author={author}
            save={(comments) => setDoc((current) => ({ ...current, comments }))}
          />
        )}
      </DocumentReadLayout>
      {message && <DocumentToast role="status">{message}</DocumentToast>}
      <DocumentReviewDialog
        state={dialog}
        doc={doc}
        author={author}
        base={base}
        reason={reason}
        setReason={(value) => {
          setReason(value);
          setError('');
        }}
        error={error}
        onClose={close}
        onReject={() => commit('반려')}
        onApprove={() => commit('확정')}
        restoreFocus={() => {
          const source =
            lastActionRef.current === 'reject'
              ? rejectRef.current
              : approveRef.current;
          if (source && !source.disabled) source.focus({ preventScroll: true });
          else backRef.current?.focus({ preventScroll: true });
        }}
      />
    </Workspace>
  );
}
