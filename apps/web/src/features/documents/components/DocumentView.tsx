'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Workspace } from '@/features/workspace/components/UI';
import { Button } from '@/components/ui/button';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import {
  useDocument,
  createDocument,
  transition,
  type Doc,
} from '@/features/documents/model/useDocument';
import { decodeDocumentId } from '@/features/documents/model/documentCatalog';
import { useReadReports } from '@/features/reports/model/useReadReports';
import { findTemplate } from '@/features/catalog/model/templateCatalog';
import { DocumentComments } from '@/features/documents/components/DocumentComments';
import {
  DocumentReviewDialog,
  type ReviewDialogState,
} from '@/features/documents/components/DocumentReviewDialog';
import { documentViewSections } from '@/features/documents/model/documentViewContent';
import { documents, sampleIds } from '@/features/home/model/sample';
import '@/styles/doc-view.css';

export function DocumentView({
  base,
  space,
  id: routeId,
  params,
}: {
  base: string;
  space: string;
  id: string;
  params: Record<string, string>;
}) {
  const id = decodeDocumentId(routeId),
    titleId = 'document-view-title';
  const sample = space === 'demo' && id === '로딩 시간 최적화 개선 보고';
  const rejectedPreview = sample && params.preview === 'rejected';
  const [savedDoc, persistDoc] = useDocument(
    space,
    id,
    rejectedPreview ? {} : params,
  );
  const [previewDoc, setPreviewDoc] = useState<Doc>(() => ({
    ...createDocument(space, id),
    status: '반려',
    reason:
      '수치 기준 기기가 없어서 근거가 부족해요.\n저사양 기기 측정값을 추가한 뒤 다시 요청해 주세요.',
  }));
  const doc = rejectedPreview ? previewDoc : savedDoc;
  const setDoc = (next: Doc | ((current: Doc) => Doc)) => {
    if (!rejectedPreview) return persistDoc(next);
    setPreviewDoc(next);
    return true;
  };
  useReadReports(space, rejectedPreview ? undefined : 'docs/' + id);
  const fixture = documents.find(
    (row) => sampleIds[row[2]] === space && row[0] === id,
  );
  const author =
    doc.author ||
    (sample
      ? '안지호'
      : fixture
        ? (
            {
              이: '이승열',
              정: '정하린',
              김: '김민재',
              안: '안지호',
            } as Record<string, string>
          )[fixture[7]] || '작성자'
        : '이승열');
  const reviewer = doc.reviewer || '김도윤';
  const [chosenDialog, setDialog] = useState<ReviewDialogState | undefined>();
  const dialog =
    chosenDialog !== undefined
      ? chosenDialog
      : params.reject && doc.status === '검토대기'
        ? 'reject'
        : params.done && doc.status === '반려'
          ? 'done'
          : null;
  const [reason, setReason] = useState(''),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const backRef = useRef<HTMLAnchorElement>(null),
    rejectRef = useRef<HTMLButtonElement>(null),
    approveRef = useRef<HTMLButtonElement>(null);
  const lastAction = useRef<'reject' | 'approve'>('reject');
  const documentType =
    findTemplate(doc.templateId || '')?.kind || fixture?.[3] || '문서';
  const sections = sample ? documentViewSections(doc) : doc.sections;
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 2500);
    return () => clearTimeout(timer);
  }, [message]);
  const close = () => {
    setDialog(null);
    setReason('');
    setError('');
  };
  const commit = (target: string) => {
    const next = transition(doc, target, reviewer, reason);
    if (!next || !setDoc(next)) {
      setError(
        '문서 상태를 저장하지 못했어요. 입력한 내용을 유지했으니 다시 시도해 주세요.',
      );
      return false;
    }
    setError('');
    if (target === '반려') setDialog('done');
    else {
      setDialog(null);
      setMessage('문서를 확정했어요.');
    }
    return true;
  };
  return (
    <Workspace title="문서 열람" space={space}>
      <header className="docViewHeader">
        <Link
          href={base + '/board'}
          ref={backRef}
          className="docViewBack"
          aria-label="보드로 돌아가기"
        >
          <ChevronLeft size={18} />
        </Link>
        <nav className="docViewBreadcrumb" aria-label="문서 위치">
          <Link href={base + '/board'}>보드</Link>
          <span>/</span>
          <strong>{doc.title || '제목 없음'}</strong>
        </nav>
        <span className="docViewStatus" data-status={doc.status}>
          {doc.status === '작성한 문서' ? '작성 중' : doc.status}
        </span>
        <span className="docViewMetadata" title={`${reviewer} 리뷰어 프리뷰`}>
          {author} 작성 · 리뷰어 {reviewer} 팀장{sample ? ' · 12/1 수정' : ''}
        </span>
        <div className="docViewHeaderActions">
          {doc.status === '검토대기' ? (
            <>
              <Button
                variant="outline"
                className="docRejectButton"
                ref={rejectRef}
                onClick={() => {
                  lastAction.current = 'reject';
                  setReason('');
                  setError('');
                  setDialog('reject');
                }}
              >
                반려
              </Button>
              <Button
                ref={approveRef}
                onClick={() => {
                  lastAction.current = 'approve';
                  setError('');
                  setDialog('approve');
                }}
              >
                확정
              </Button>
            </>
          ) : (
            <span className="docViewStateNote">
              {doc.status === '반려'
                ? '반려됨 · 반려 사유가 저장됐어요'
                : doc.status === '확정'
                  ? '확정된 문서예요'
                  : '검토 요청 전 문서예요'}
            </span>
          )}
        </div>
      </header>
      <div className="editorSplit docViewLayout">
        <div className="documentStage docViewStage">
          <article
            className="paper docViewPaper"
            aria-labelledby={titleId}
            data-sample={sample}
            data-annotations={sample && !doc.sections?.length}
          >
            <span className="docViewType" data-type={documentType}>
              {documentType}
            </span>
            <h2 id={titleId}>{doc.title || '제목 없음'}</h2>
            <DynamicEditor
              key={space + '/' + id}
              body={doc.body}
              sections={sections}
            />
          </article>
        </div>
        <DocumentComments
          doc={doc}
          space={space}
          id={id}
          reviewer={reviewer}
          author={author}
          save={(comments) => setDoc((current) => ({ ...current, comments }))}
        />
      </div>
      {message && (
        <p className="docViewToast" role="status">
          {message}
        </p>
      )}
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
            lastAction.current === 'reject'
              ? rejectRef.current
              : approveRef.current;
          if (source && !source.disabled) source.focus({ preventScroll: true });
          else backRef.current?.focus({ preventScroll: true });
        }}
      />
    </Workspace>
  );
}
