'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import {
  WorkspaceActions,
  WorkspaceEditorActions,
  WorkspaceChip,
  WorkspaceButton,
} from '@/features/workspace/components/WorkspacePrimitives';
import {
  EditorBack,
  EditorBreadcrumb,
  EditorStatus,
  EditorHeaderActions,
  EditorSaveStatus,
} from '@/features/editor/components/EditorLayout';

import { Button } from '@/components/ui';
import { ArrowRight, Check, ChevronLeft, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import type { PreviewDocumentState } from '../hooks/usePreviewDocument';
export function PreviewDocumentHeader(state: PreviewDocumentState) {
  const {
    base,
    edit,
    setRequestError,
    href,
    draft,
    doc,
    validReviewer,
    setReason,
    setMessage,
    setDialog,
    move,
  } = state;
  return (
    <>
      <WorkspaceActions>
        <WorkspaceEditorActions>
          <div
            className={marketingClassNames(
              catalogClassNames(managementClassNames('actions editorActions')),
            )}
          >
            {edit ? (
              <>
                <EditorBack>
                  <Link
                    href={base + '/board'}
                    className={'writeBack'}
                    aria-label="보드로 돌아가기"
                  >
                    <ChevronLeft size={18} />
                  </Link>
                </EditorBack>
                <EditorBreadcrumb>
                  <div
                    className={
                      'writeBreadcrumb flex-1 min-w-0 [&>span]:shrink-0 [&>strong]:min-w-0 [&>strong]:truncate'
                    }
                  >
                    <span>보드</span>
                    <span>/</span>
                    <strong>{edit ? '새 보고서' : '문서 열람'}</strong>
                  </div>
                </EditorBreadcrumb>
                <EditorStatus>
                  <span className={'writeStatus shrink-0'}>
                    {doc.status === '작성한 문서' ? '작성 중' : doc.status}
                  </span>
                </EditorStatus>
              </>
            ) : (
              <>
                <Link href={base + '/board'}>‹　보드　/　문서 열람</Link>
                <WorkspaceChip>
                  <span className={'chip'}>{doc.status}</span>
                </WorkspaceChip>
              </>
            )}
            {edit ? (
              <EditorHeaderActions>
                <div className={'writeHeaderActions shrink-0'}>
                  <EditorSaveStatus>
                    <span className={'writeSaveStatus'} role="status">
                      {draft.state === 'saving' ? (
                        <>
                          <LoaderCircle size={13} className={'animate-spin'} />
                          저장 중…
                        </>
                      ) : draft.state === 'error' ? (
                        '저장하지 못했어요'
                      ) : (
                        <>
                          <Check size={13} />
                          방금 저장됨
                        </>
                      )}
                    </span>
                  </EditorSaveStatus>
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (draft.save()) setMessage('저장했어요');
                    }}
                  >
                    저장
                  </Button>
                  <Button
                    title={
                      !validReviewer
                        ? '현재 팀장 중에서 리뷰어를 지정해 주세요'
                        : undefined
                    }
                    disabled={
                      !validReviewer ||
                      ['확정', '검토대기'].includes(doc.status)
                    }
                    onClick={() => {
                      setRequestError('');
                      setDialog('request');
                    }}
                  >
                    검토 요청
                    <ArrowRight size={15} />
                  </Button>
                </div>
              </EditorHeaderActions>
            ) : (
              <>
                <WorkspaceButton>
                  <Link
                    className={catalogClassNames('button')}
                    href={href + '/edit'}
                  >
                    편집
                  </Link>
                </WorkspaceButton>
                <Button
                  variant="outline"
                  disabled={doc.status !== '검토대기'}
                  onClick={() => move('확정')}
                >
                  확정
                </Button>
                <Button
                  variant="outline"
                  disabled={doc.status !== '검토대기'}
                  onClick={() => {
                    setReason('');
                    setDialog('action');
                  }}
                >
                  반려
                </Button>
              </>
            )}
          </div>
        </WorkspaceEditorActions>
      </WorkspaceActions>
    </>
  );
}
