'use client';
import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { WorkspaceButton } from '@/features/workspace/components/WorkspacePrimitives';
import {
  EditorSaveError,
  EditorToast,
} from '@/features/editor/components/EditorLayout';

import { Button } from '@/components/ui';
import { findTemplate } from '@/features/catalog/utils/templateCatalog';
import Link from 'next/link';
import { Workspace } from '@/features/workspace/components/UI';
import { usePreviewDocument } from '../hooks/usePreviewDocument';
import { PreviewDocumentHeader } from './PreviewDocumentHeader';
import { PreviewDocumentBody } from './PreviewDocumentBody';
import { PreviewDocumentDialogs } from './PreviewDocumentDialogs';
export function PreviewDocumentEditor(
  props: Parameters<typeof usePreviewDocument>[0],
) {
  const state = usePreviewDocument(props);
  const { base, space, edit, params, draft, doc, message, setMessage } = state;
  if (edit && findTemplate(params.template ?? '')?.usable === false)
    return (
      <Workspace space={space} title="문서 작성">
        <div className={'writeUnavailable'} role="status">
          <h2>자동으로 만들어지는 보고서예요</h2>
          <p>유저 반응 보고서는 매주 금요일에 자동으로 만들어져요.</p>
          <WorkspaceButton>
            <Link
              className={catalogClassNames('button')}
              href={base + '/templates'}
            >
              템플릿으로 돌아가기
            </Link>
          </WorkspaceButton>
        </div>
      </Workspace>
    );
  return (
    <Workspace space={space} title={edit ? '문서 작성' : '문서 열람'}>
      <PreviewDocumentHeader {...state} />
      {edit && draft.state === 'error' && (
        <EditorSaveError>
          <div className={'writeSaveError'} role="alert">
            변경사항을 저장하지 못했어요. 입력한 내용은 유지돼요.
            <Button
              variant="outline"
              onClick={() => {
                if (draft.save()) setMessage('저장했어요');
              }}
            >
              다시 시도
            </Button>
          </div>
        </EditorSaveError>
      )}
      <PreviewDocumentBody {...state} />
      {message && (
        <EditorToast>
          <p className={'writeToast'} role="status">
            {message}
          </p>
        </EditorToast>
      )}
      {!!doc.history?.length && (
        <details>
          <summary>이전 반려 사유</summary>
          {doc.history.map((note, i) => (
            <p key={i}>{note}</p>
          ))}
        </details>
      )}
      <PreviewDocumentDialogs {...state} />
    </Workspace>
  );
}
