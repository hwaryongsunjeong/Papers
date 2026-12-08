'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import {
  WorkspaceActions,
  WorkspaceEditorActions,
  WorkspaceSplit,
  WorkspaceEditorSplit,
  WorkspaceDocumentStage,
  WorkspacePaper,
  WorkspaceField,
} from '@/features/workspace/components/WorkspacePrimitives';
import {
  EditorBreadcrumb,
  EditorStatus,
  EditorHeaderActions,
  EditorSaveStatus,
} from '@/features/editor/components/EditorLayout';
import {
  WorkspaceDocumentToolbar,
  WorkspacePaperMeta,
} from '@/features/workspace/components/WorkspacePrimitives2';

import { ArrowRight, Check, ChevronLeft, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { documentContent } from '@/features/editor/utils/editorContent';
import { ServerComments } from './ServerComments';
import { statusLabel, startedAt } from '../utils/serverDocument';
import type { ServerEditorState } from '../hooks/useServerDocumentEditor';
import {
  ServerDocumentConflict,
  ServerDocumentHistory,
} from './ServerDocumentNotices';
import { ServerDocumentDialog } from './ServerDocumentDialog';
import { ServerDocumentSidebar } from './ServerDocumentSidebar';
export function ServerDocumentWrite(model: ServerEditorState) {
  const {
    state,
    doc,
    busy,
    dirty,
    conflict,
    save,
    update,
    editorActions,
    templateName,
    showThread,
    setDialog,
    leave,
  } = model;
  const back = (className: string) => (
    <button
      type="button"
      className={marketingClassNames(
        catalogClassNames(managementClassNames(className)),
      )}
      aria-label="목록"
      disabled={busy}
      onClick={leave}
    >
      <ChevronLeft size={18} />
    </button>
  );
  return (
    <>
      <WorkspaceActions>
        <WorkspaceEditorActions>
          <div
            className={marketingClassNames(
              catalogClassNames(managementClassNames('actions editorActions')),
            )}
          >
            {back(
              "writeBack cursor-pointer [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:grid [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:place-items-center [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:w-10 [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:h-10 [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:[flex:0_0_40px] [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:pt-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:pr-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:pb-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:pl-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:mt-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:mr-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:mb-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:ml-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:[border:0] [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:rounded-[12px] [[data-workspace][data-view='문서_작성']_.editorActions_>_&:first-child]:bg-muted",
            )}
            <EditorBreadcrumb>
              <div
                className={
                  'writeBreadcrumb flex-1 min-w-0 [&>span]:shrink-0 [&>strong]:min-w-0 [&>strong]:truncate'
                }
              >
                <span>보드</span>
                <span>/</span>
                <strong>{doc.title || '새 보고서'}</strong>
              </div>
            </EditorBreadcrumb>
            <EditorStatus>
              <span className={'writeStatus shrink-0'}>
                {statusLabel[doc.status]}
              </span>
            </EditorStatus>
            <EditorHeaderActions>
              <div className={'writeHeaderActions shrink-0'}>
                <EditorSaveStatus>
                  <span className={'writeSaveStatus'} role="status">
                    {busy ? (
                      <>
                        <LoaderCircle size={13} className={'animate-spin'} />
                        처리 중…
                      </>
                    ) : dirty ? (
                      '저장하지 않은 변경'
                    ) : (
                      <>
                        <Check size={13} />
                        저장됨
                      </>
                    )}
                  </span>
                </EditorSaveStatus>
                <Button
                  variant="outline"
                  disabled={busy || conflict}
                  onClick={save}
                >
                  저장
                </Button>
                <Button
                  title={
                    !doc.reviewerId
                      ? '리뷰어로 팀장을 지정해 주세요'
                      : dirty
                        ? '먼저 저장해 주세요'
                        : undefined
                  }
                  disabled={busy || dirty || conflict || !doc.reviewerId}
                  onClick={() => setDialog('request')}
                >
                  검토 요청
                  <ArrowRight size={15} />
                </Button>
              </div>
            </EditorHeaderActions>
          </div>
        </WorkspaceEditorActions>
      </WorkspaceActions>
      <ServerDocumentConflict {...model} />
      <WorkspaceSplit>
        <WorkspaceEditorSplit>
          <div className={'split editorSplit'}>
            <WorkspaceDocumentStage>
              <div className={'documentStage'}>
                <WorkspaceDocumentToolbar>
                  <div id="document-toolbar" />
                </WorkspaceDocumentToolbar>
                <WorkspacePaper>
                  <article className={'paper'}>
                    <WorkspacePaperMeta>
                      <small className={'paperMeta'}>
                        <span>{templateName}</span>
                        {startedAt(doc.createdAt)}
                      </small>
                    </WorkspacePaperMeta>
                    <WorkspaceField>
                      <label className={managementClassNames('field')}>
                        <span className={'sr-only'}>문서 제목</span>
                        <input
                          aria-label="문서 제목"
                          placeholder="제목 없음"
                          value={doc.title}
                          maxLength={300}
                          disabled={busy}
                          onChange={(e) => update({ title: e.target.value })}
                        />
                      </label>
                    </WorkspaceField>
                    <DynamicEditor
                      actionsRef={editorActions}
                      key={doc.id}
                      {...documentContent(doc.content.blocks)}
                      editable={!busy}
                      toolbar
                      onChange={(change) => {
                        update({
                          content: {
                            schemaVersion: 1,
                            blocks:
                              change.sections?.flatMap((s) => s.blocks) ?? [],
                          },
                          body: change.body,
                        });
                        return true;
                      }}
                    />
                  </article>
                </WorkspacePaper>
                <ServerDocumentHistory {...model} />
                {showThread && (
                  <div
                    data-document-comments
                    className={
                      'w-[min(820px,calc(100%_-_32px))] mt-4 mx-auto mb-8 py-5 px-6 rounded-[18px] bg-white [&>section]:border-t-0 [&>section]:pt-0 [&_article]:border [&_article]:border-border [&_textarea]:w-full [&_textarea]:min-h-24 [&_textarea]:p-3 [&_textarea]:border [&_textarea]:border-border [&_textarea]:rounded-xl'
                    }
                  >
                    <ServerComments state={state} />
                  </div>
                )}
              </div>
            </WorkspaceDocumentStage>
            <ServerDocumentSidebar {...model} />
          </div>
        </WorkspaceEditorSplit>
      </WorkspaceSplit>
      <ServerDocumentDialog {...model} />
    </>
  );
}
