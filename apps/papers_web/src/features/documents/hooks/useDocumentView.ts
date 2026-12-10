'use client';

import { useEffect, useRef, useState } from 'react';
import { useDocument } from '@/features/documents/hooks/useDocument';
import { createDocument } from '@/features/documents/__fixtures__/createDocument';
import { transition, type Doc } from '@/features/documents/utils/document';
import { decodeDocumentId } from '@/features/documents/utils/documentCatalog';
import { useReadReports } from '@/features/reports/hooks/useReadReports';
import { findTemplate } from '@/features/catalog/utils/templateCatalog';
import { type ReviewDialogState } from '@/features/documents/components/DocumentReviewDialog';
import { documentViewSections } from '@/features/documents/utils/documentViewContent';
import { documents, sampleIds } from '@/features/home/__fixtures__/sample';

export function useDocumentView({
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
  const lastActionRef = useRef<'reject' | 'approve'>('reject');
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
  return {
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
    setDialog,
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
  };
}
export type DocumentViewState = ReturnType<typeof useDocumentView>;
