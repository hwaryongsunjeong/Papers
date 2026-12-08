'use client';
import { LoadingState } from '@/components/common/LoadingState';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import {
  EditorSaveError,
  EditorBack,
  EditorBreadcrumb,
  EditorHeaderActions,
  EditorToast,
} from '@/features/editor/components/EditorLayout';
import {
  WorkspaceActions,
  WorkspaceEditorActions,
  WorkspacePaper,
} from '@/features/workspace/components/WorkspacePrimitives';

import { Workspace } from '@/features/workspace/components/UI';
import { ChevronLeft } from 'lucide-react';
import { ServerDocumentEditor } from './ServerDocumentEditor';
import { Button } from '@/components/ui';
import { useServerDocumentPage } from '../hooks/useServerDocumentPage';
export function ServerDocumentPage(
  props: Parameters<typeof useServerDocumentPage>[0],
) {
  const { space, id, state, createRequested, setCreateRequested, back } =
    useServerDocumentPage(props);
  return (
    <Workspace
      title={state.doc && !state.canEdit ? '문서 열람' : '문서 작성'}
      space={space}
    >
      {state.error && (
        <EditorSaveError>
          <p className={'writeSaveError'} role="alert">
            {state.error}
          </p>
        </EditorSaveError>
      )}
      {state.restored && (
        <p className={'mt-3 mx-5 mb-0 text-muted-foreground'} role="status">
          미저장 문서 초안을 복원했어요.
        </p>
      )}
      {state.doc ? (
        <ServerDocumentEditor key={state.doc.id} state={state} onBack={back} />
      ) : (
        <>
          <WorkspaceActions>
            <WorkspaceEditorActions>
              <div
                className={marketingClassNames(
                  catalogClassNames(
                    managementClassNames('actions editorActions'),
                  ),
                )}
              >
                <EditorBack>
                  <button
                    type="button"
                    className={'writeBack'}
                    aria-label="보드로 돌아가기"
                    onClick={back}
                  >
                    <ChevronLeft size={18} />
                  </button>
                </EditorBack>
                <EditorBreadcrumb>
                  <div
                    className={
                      'writeBreadcrumb flex-1 min-w-0 [&>span]:shrink-0 [&>strong]:min-w-0 [&>strong]:truncate'
                    }
                  >
                    <span>보드</span>
                    <span>/</span>
                    <strong>{id === 'new' ? '새 보고서' : '문서'}</strong>
                  </div>
                </EditorBreadcrumb>
                <EditorHeaderActions>
                  <div className={'writeHeaderActions shrink-0'} />
                </EditorHeaderActions>
              </div>
            </WorkspaceEditorActions>
          </WorkspaceActions>
          <div
            className={
              'flex-1 grid place-items-start justify-items-center py-10 px-4 overflow-auto [&>article]:grid [&>article]:justify-items-center [&>article]:gap-3.5 [&>article]:w-[min(560px,100%)] [&>article]:py-10 [&>article]:px-7 [&>article]:rounded-[22px] [&>article]:text-center [&_p]:text-muted-foreground [&_p]:break-keep [&_p]:m-0 [&_h2]:m-0 [&_.actions]:mt-2.5'
            }
          >
            <WorkspacePaper>
              <article className={'paper'}>
                <h2>
                  {!state.busy &&
                    (id === 'new' ? '새 보고서를 시작할까요?' : '문서')}
                </h2>
                <div>
                  {state.busy ? (
                    <LoadingState />
                  ) : id === 'new' ? (
                    '선택한 양식으로 새 초안을 만들까요? 페이지를 여는 것만으로 문서가 저장되지는 않아요.'
                  ) : (
                    '문서를 선택해 주세요.'
                  )}
                </div>
                {id === 'new' && createRequested && state.error && (
                  <p>
                    생성 결과를 확인하지 못했어요. 중복 생성을 피하려면 보드에서
                    문서를 먼저 확인해 주세요.
                  </p>
                )}
                <WorkspaceActions>
                  <div
                    className={marketingClassNames(
                      catalogClassNames(managementClassNames('actions')),
                    )}
                  >
                    <Button variant="outline" onClick={back}>
                      보드로 돌아가기
                    </Button>
                    {id === 'new' && (
                      <Button
                        disabled={createRequested || state.busy}
                        onClick={() => setCreateRequested(true)}
                      >
                        초안 만들기
                      </Button>
                    )}
                  </div>
                </WorkspaceActions>
              </article>
            </WorkspacePaper>
          </div>
        </>
      )}
      {state.notice && (
        <EditorToast>
          <p className={'writeToast'} role="status">
            {state.notice}
          </p>
        </EditorToast>
      )}
    </Workspace>
  );
}
