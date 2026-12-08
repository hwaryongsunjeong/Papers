'use client';

import { DocumentReadHeader, DocumentBreadcrumb, DocumentStatus, DocumentMetadata, DocumentHeaderActions } from './DocumentReadLayout';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui';
import type { DocumentViewState } from '../hooks/useDocumentView';
export function DocumentViewHeader(state: DocumentViewState) {
  const {
    base,
    sample,
    doc,
    author,
    reviewer,
    setDialog,
    setReason,
    setError,
    backRef,
    rejectRef,
    approveRef,
    lastAction,
  } = state;
  return (
      <DocumentReadHeader>
        <Link
          href={base + '/board'}
          ref={backRef}
          className="grid place-items-center shrink-0 size-10 rounded-xl bg-muted hover:bg-border max-[681px]:size-9"
         aria-label="보드로 돌아가기"
        >
          <ChevronLeft size={18} />
        </Link>
        <DocumentBreadcrumb aria-label="문서 위치">
          <Link href={base + '/board'}>보드</Link>
          <span>/</span>
          <strong>{doc.title || '제목 없음'}</strong>
        </DocumentBreadcrumb>
        <DocumentStatus  data-status={doc.status}>
          {doc.status === '작성한 문서' ? '작성 중' : doc.status}
        </DocumentStatus>
        <DocumentMetadata  title={`${reviewer} 리뷰어 프리뷰`}>
          {author} 작성 · 리뷰어 {reviewer} 팀장{sample ? ' · 12/1 수정' : ''}
        </DocumentMetadata>
        <DocumentHeaderActions >
          {doc.status === '검토대기' ? (
            <>
              <Button
                variant="outline"
                className="text-destructive border-[#f5b995] bg-white hover:bg-(--pb-rejected-bg)"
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
            <span className="text-caption text-muted-foreground max-[681px]:text-xs">
              {doc.status === '반려'
                ? '반려됨 · 반려 사유가 저장됐어요'
                : doc.status === '확정'
                  ? '확정된 문서예요'
                  : '검토 요청 전 문서예요'}
            </span>
          )}
        </DocumentHeaderActions>
      </DocumentReadHeader>
  );
}
