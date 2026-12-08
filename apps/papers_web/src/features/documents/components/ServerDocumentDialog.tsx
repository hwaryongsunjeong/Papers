'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import {
  WorkspaceField,
  WorkspaceActions,
} from '@/features/workspace/components/WorkspacePrimitives';

import { Button } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import type { ServerEditorState } from '../hooks/useServerDocumentEditor';
export function ServerDocumentDialog(model: ServerEditorState) {
  const { doc, busy, transition, name, dialog, setDialog, reason, setReason } =
    model;
  return (
    <WorkspaceDialog
      className={'sm:max-w-[480px]'}
      title={
        dialog === 'request'
          ? '검토를 요청할까요?'
          : dialog === 'approve'
            ? '문서를 확정할까요?'
            : '문서를 반려할까요?'
      }
      open={!!dialog}
      onOpenChange={() => setDialog(null)}
    >
      {dialog === 'request' && (
        <p>{name(doc.reviewerId ?? '')} 님에게 검토를 요청해요.</p>
      )}
      {dialog === 'approve' && (
        <p>‘{doc.title || '제목 없음'}’ 문서를 확정 상태로 변경해요.</p>
      )}
      {dialog === 'reject' && (
        <WorkspaceField>
          <label className={managementClassNames('field')}>
            반려 사유
            <textarea
              required
              maxLength={4000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        </WorkspaceField>
      )}
      <WorkspaceActions>
        <div
          className={marketingClassNames(
            catalogClassNames(managementClassNames('actions')),
          )}
        >
          <Button
            variant="outline"
            onClick={() => {
              setReason('');
              setDialog(null);
            }}
          >
            취소
          </Button>
          <Button
            disabled={busy || (dialog === 'reject' && !reason.trim())}
            onClick={() => {
              const action = dialog;
              setDialog(null);
              if (action === 'request') void transition('review-request');
              else if (action === 'approve') void transition('approve');
              else void transition('reject', reason.trim());
            }}
          >
            {dialog === 'request'
              ? '검토 요청'
              : dialog === 'approve'
                ? '확정하기'
                : '반려하기'}
          </Button>
        </div>
      </WorkspaceActions>
    </WorkspaceDialog>
  );
}
