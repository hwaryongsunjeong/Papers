'use client';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import {
  WorkspaceSuccessMark,
  WorkspaceReasonChoices,
} from '@/features/workspace/components/WorkspacePrimitives2';
import { WorkspaceActions } from '@/features/workspace/components/WorkspacePrimitives';
import { EditorReplaceCopy } from '@/features/editor/components/EditorLayout';
import { EditorTemplateLabel } from '@/features/editor/components/EditorLibrary';

import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button } from '@/components/ui';
import {
  customTemplate,
  libraryContent,
} from '@/features/catalog/utils/customTemplates';
import { findTemplate } from '@/features/catalog/utils/templateCatalog';
import Link from 'next/link';
import { Field } from '@/features/workspace/components/UI';
import type { PreviewDocumentState } from '../hooks/usePreviewDocument';
export function PreviewDocumentDialogs(state: PreviewDocumentState) {
  const {
    base,
    edit,
    requestError,
    custom,
    href,
    router,
    leaveTo,
    setLeaveTo,
    draft,
    doc,
    candidate,
    reason,
    setReason,
    setMessage,
    dialog,
    setDialog,
    update,
    move,
  } = state;
  return (
    <>
      <WorkspaceDialog
        className={'text-center sm:max-w-[480px]'}
        title="반려했어요"
        open={dialog === 'finished'}
        onOpenChange={() => setDialog('closed')}
      >
        <WorkspaceSuccessMark>
          <div className={'successMark'}>✓</div>
        </WorkspaceSuccessMark>
        <p>작성자가 사유를 확인하고 문서를 수정할 수 있어요.</p>
        {doc.reason && <blockquote>{doc.reason}</blockquote>}
        <WorkspaceActions>
          <div
            className={marketingClassNames(
              catalogClassNames(managementClassNames('actions')),
            )}
          >
            <Button variant="outline" onClick={() => setDialog('closed')}>
              문서 보기
            </Button>
            <Button asChild>
              <Link href={base + '/board'}>보드로 가기</Link>
            </Button>
          </div>
        </WorkspaceActions>
      </WorkspaceDialog>
      <WorkspaceDialog
        className={edit ? 'sm:max-w-[460px]' : 'sm:max-w-[560px]'}
        title={edit ? '이 템플릿을 선택하시겠습니까?' : '문서를 반려할까요?'}
        open={dialog === 'action'}
        onOpenChange={() => {
          setDialog('closed');
          setReason('');
        }}
      >
        {edit && findTemplate(candidate)?.usable === false ? (
          <p>
            유저 반응 보고서는 매주 금요일에 자동으로 만들어져요. 직접 적용할 수
            없어요.
          </p>
        ) : edit ? (
          <EditorReplaceCopy>
            <div className={'writeReplaceCopy'}>
              <EditorTemplateLabel>
                <span className={'writeTemplateLabel'}>
                  {findTemplate(candidate)?.label ?? '내 템플릿'}
                </span>
              </EditorTemplateLabel>
              <p>기존 콘텐츠가 제거되고 선택된 템플릿으로 대체됩니다.</p>
              <Link
                data-save-before-navigation="true"
                href={
                  base +
                  '/docs/new/edit?template=' +
                  encodeURIComponent(candidate)
                }
                onClick={(event) => {
                  event.preventDefault();
                  if (draft.save())
                    router.push(
                      base +
                        '/docs/new/edit?template=' +
                        encodeURIComponent(candidate),
                    );
                }}
              >
                또는 이 콘텐츠를 유지하고 새 페이지 또는 문서를 시작하세요
              </Link>
            </div>
          </EditorReplaceCopy>
        ) : (
          <div>
            <p>
              작성자가 수정할 수 있도록 사유를 남겨 주세요. 반려 사유는 문서와
              함께 전달돼요.
            </p>
            <WorkspaceReasonChoices>
              <div className={'reasonChoices'}>
                {[
                  '근거 보완 필요',
                  '수치 확인 필요',
                  '형식 수정',
                  '일정 조정',
                ].map((note) => (
                  <Button
                    type="button"
                    variant="outline"
                    key={note}
                    aria-pressed={reason
                      .split('\n')
                      .includes(note.replace(/ 필요$/, '') + '이 필요해요.')}
                    onClick={() =>
                      setReason((current) => {
                        const line =
                          note.replace(/ 필요$/, '') + '이 필요해요.';
                        return current.split('\n').includes(line)
                          ? current
                          : [current, line].filter(Boolean).join('\n');
                      })
                    }
                  >
                    {note}
                  </Button>
                ))}
              </div>
            </WorkspaceReasonChoices>
            <Field name="반려 사유">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
            <small>{reason.length}자</small>
          </div>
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
                setDialog('closed');
                setReason('');
              }}
            >
              취소
            </Button>
            <Button
              disabled={
                edit
                  ? findTemplate(candidate)?.usable === false
                  : !reason.trim()
              }
              onClick={() => {
                if (edit) {
                  if (findTemplate(candidate)?.usable === false) return;
                  if (
                    update({
                      templateId:
                        customTemplate(custom, candidate)?.id ??
                        findTemplate(candidate)?.id ??
                        candidate,
                      ...libraryContent(candidate, custom),
                    })
                  ) {
                    setDialog('closed');
                    setMessage('템플릿을 적용했어요');
                  }
                } else {
                  if (!move('반려', reason)) return;
                  setMessage('반려했어요.');
                  setDialog('finished');
                }
              }}
            >
              {edit ? '확인' : '반려하기'}
            </Button>
          </div>
        </WorkspaceActions>
      </WorkspaceDialog>
      <WorkspaceDialog
        title="검토를 요청할까요?"
        open={dialog === 'request'}
        onOpenChange={() => setDialog('closed')}
      >
        <p>{doc.reviewer} 님에게 검토를 요청해요.</p>
        {requestError && <p role="alert">{requestError}</p>}
        <WorkspaceActions>
          <div
            className={marketingClassNames(
              catalogClassNames(managementClassNames('actions')),
            )}
          >
            <Button variant="outline" onClick={() => setDialog('closed')}>
              취소
            </Button>
            <Button
              onClick={() => {
                if (!move('검토대기')) return;
                setDialog('closed');
                router.push(href + '?requested=1');
              }}
            >
              검토 요청
            </Button>
          </div>
        </WorkspaceActions>
      </WorkspaceDialog>
      <WorkspaceDialog
        title="저장하지 않은 내용이 있어요"
        open={dialog === 'leave'}
        onOpenChange={() => {
          setDialog('closed');
          setLeaveTo('');
        }}
      >
        <p>저장하지 않고 나가거나, 변경사항을 저장한 뒤 이동할 수 있어요.</p>
        <WorkspaceActions>
          <div
            className={marketingClassNames(
              catalogClassNames(managementClassNames('actions')),
            )}
          >
            <Button
              variant="outline"
              onClick={() => {
                draft.discard();
                setDialog('closed');
                router.push(leaveTo);
              }}
            >
              확인
            </Button>
            <Button
              onClick={() => {
                if (draft.save()) {
                  setDialog('closed');
                  router.push(leaveTo);
                }
              }}
            >
              저장
            </Button>
          </div>
        </WorkspaceActions>
      </WorkspaceDialog>
    </>
  );
}
