'use client';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import { ServerDocumentPage } from './ServerDocumentPage';
import { DocumentView } from '@/features/documents/components/DocumentView';
import { UserAvatar } from '@/components/common/UserAvatar';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button } from '@/components/ui/button';
import { ArrowRight, Check, ChevronLeft, LoaderCircle } from 'lucide-react';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import type { EditorActions } from '@/features/editor/components/RichEditor';
import { blockContent } from '@/features/editor/model/editorContent';
import { useCustomTemplates } from '@/features/catalog/model/useCustomTemplates';
import {
  customTemplate,
  libraryContent,
} from '@/features/catalog/model/customTemplates';
import { findTemplate } from '@/features/catalog/model/templateCatalog';
import { decodeDocumentId } from '@/features/documents/model/documentCatalog';
import {
  useDocument,
  transition,
  type Doc,
} from '@/features/documents/model/useDocument';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useEditorDraft } from '@/features/editor/model/useEditorDraft';
import { EditorSidebar } from '@/features/editor/components/EditorSidebar';
import Link from 'next/link';
import { Workspace, Field } from '@/features/workspace/components/UI';
import { useReadReports } from '@/features/reports/model/useReadReports';
import { useStored } from '@/features/workspace/model/useStored';
import { improvementComments } from '@/features/workspace/model/fixtures';
import {
  initialReviewMembers,
  type ReviewMember,
} from '@/features/documents/model/reviewMembers';
function DocumentContent({
  base,
  space,
  id: routeId,
  edit,
  params,
}: {
  base: string;
  space: string;
  id: string;
  edit: boolean;
  params: Record<string, string>;
}) {
  const [profile] = useStored('profile', { name: '이승열' });
  const [members] = useStored<ReviewMember[]>(
    base + '/members',
    initialReviewMembers,
  );
  const [requestError, setRequestError] = useState('');
  const [custom] = useCustomTemplates(space);
  const id = decodeDocumentId(routeId);
  useReadReports(space, edit ? undefined : 'docs/' + id);
  const href = base + '/docs/' + encodeURIComponent(id);
  const router = useRouter();
  const [savedDoc, setDoc] = useDocument(space, id, params);
  const [leaveTo, setLeaveTo] = useState('');
  const draft = useEditorDraft(savedDoc, setDoc, !!leaveTo);
  const doc = edit ? draft.doc : savedDoc;
  const validReviewer = members.some(
    (member) => member.name === doc.reviewer && member.role === '팀장',
  );
  const [tab, setTab] = useState(
      params.tab || (params.block ? '블록' : '문서 정보'),
    ),
    [candidate, setCandidate] = useState(
      params.confirm === '성과보고'
        ? 'performance-report'
        : params.confirm || '',
    ),
    [reason, setReason] = useState(''),
    [comment, setComment] = useState(''),
    [message, setMessage] = useState(
      params.requested ? '검토를 요청했어요' : '',
    );
  const editorActions = useRef<EditorActions | null>(null);
  const [chosenDialog, setDialog] = useState<
    'action' | 'finished' | 'closed' | 'request' | 'leave' | null
  >(null);
  const dialog =
    chosenDialog ??
    ((edit && params.confirm) ||
    (!edit && params.reject && doc.status === '검토대기')
      ? 'action'
      : !edit && params.done && doc.status === '반려'
        ? 'finished'
        : 'closed');
  function update(change: Partial<Doc>) {
    const next = { ...doc, ...change };
    return edit ? draft.update(change) : setDoc(next);
  }
  function move(target: string, reason = '') {
    if (target === '검토대기' && !validReviewer) {
      setRequestError('현재 팀장 중에서 리뷰어를 다시 선택해 주세요.');
      return false;
    }
    const next = transition(doc, target, doc.reviewer, reason);
    return next ? (edit ? draft.save(next) : setDoc(next)) : false;
  }
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 2500);
    return () => window.clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    if (!edit || !draft.dirty) return;
    const guardLink = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest('a[href]')
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target === '_blank' ||
        link.hasAttribute('download') ||
        link.dataset.saveBeforeNavigation
      )
        return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname === location.pathname)
        return;
      event.preventDefault();
      event.stopPropagation();
      setLeaveTo(url.pathname + url.search + url.hash);
      setDialog('leave');
    };
    document.addEventListener('click', guardLink, true);
    return () => document.removeEventListener('click', guardLink, true);
  }, [edit, draft.dirty]);
  if (edit && findTemplate(params.template ?? '')?.usable === false)
    return (
      <Workspace space={space} title="문서 작성">
        <div className="writeUnavailable" role="status">
          <h2>자동으로 만들어지는 보고서예요</h2>
          <p>유저 반응 보고서는 매주 금요일에 자동으로 만들어져요.</p>
          <Link className="button" href={base + '/templates'}>
            템플릿으로 돌아가기
          </Link>
        </div>
      </Workspace>
    );
  return (
    <Workspace space={space} title={edit ? '문서 작성' : '문서 열람'}>
      <div className="actions editorActions">
        {edit ? (
          <>
            <Link
              href={base + '/board'}
              className="writeBack"
              aria-label="보드로 돌아가기"
            >
              <ChevronLeft size={18} />
            </Link>
            <div className="writeBreadcrumb">
              <span>보드</span>
              <span>/</span>
              <strong>{edit ? '새 보고서' : '문서 열람'}</strong>
            </div>
            <span className="writeStatus">
              {doc.status === '작성한 문서' ? '작성 중' : doc.status}
            </span>
          </>
        ) : (
          <>
            <Link href={base + '/board'}>‹　보드　/　문서 열람</Link>
            <span className="chip">{doc.status}</span>
          </>
        )}
        {edit ? (
          <div className="writeHeaderActions">
            <span className="writeSaveStatus" role="status">
              {draft.state === 'saving' ? (
                <>
                  <LoaderCircle size={13} className="animate-spin" />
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
                !validReviewer || ['확정', '검토대기'].includes(doc.status)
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
        ) : (
          <>
            <Link className="button" href={href + '/edit'}>
              편집
            </Link>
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
      {edit && draft.state === 'error' && (
        <div className="writeSaveError" role="alert">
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
      )}
      <div className="split editorSplit">
        <div className="documentStage">
          {edit && <div id="document-toolbar" />}
          <article className="paper">
            {edit ? (
              <>
                <small className="paperMeta">
                  <span>
                    {customTemplate(custom, doc.templateId ?? '')?.name ||
                      findTemplate(doc.templateId ?? '')?.name ||
                      '템플릿 없음'}
                  </span>
                  11월 30일 월요일 작성 시작
                </small>
                <Field name="제목">
                  <input
                    placeholder="제목 없음"
                    value={doc.title}
                    onChange={(e) => update({ title: e.target.value })}
                  />
                </Field>
                <DynamicEditor
                  key={space + '/' + id}
                  body={doc.body}
                  sections={doc.sections}
                  editable
                  toolbar
                  onChange={update}
                  actionsRef={editorActions}
                />
              </>
            ) : (
              <>
                <small className="chip">개선 보고</small>
                <h2>{doc.title}</h2>
                <DynamicEditor
                  key={space + '/' + id}
                  body={doc.body}
                  sections={doc.sections}
                />
                {doc.status === '반려' && doc.reason && (
                  <p>반려 사유 · {doc.reason}</p>
                )}
              </>
            )}
          </article>
        </div>
        <aside className={edit ? 'panel writeSidebar' : 'panel'}>
          {edit ? (
            <EditorSidebar
              base={base}
              space={space}
              doc={doc}
              update={update}
              custom={custom}
              tab={tab}
              setTab={setTab}
              initialPreview={
                params.tab === '템플릿' && !params.confirm
                  ? 'weekly-report'
                  : ''
              }
              applyTemplate={(template) => {
                setCandidate(template);
                setDialog('action');
              }}
              insertBlock={(name) =>
                editorActions.current?.insert(blockContent(name))
              }
            />
          ) : (
            <>
              <h2>코멘트 {doc.comments.length}</h2>
              {doc.comments.map((entry, i) => {
                const comment =
                  typeof entry === 'string'
                    ? ((space === 'demo' && id === '로딩 시간 최적화 개선 보고'
                        ? improvementComments.find((c) => c.text === entry)
                        : undefined) ?? {
                        id: 'legacy-' + i,
                        author: '작성자 미기록',
                        role: '',
                        text: entry,
                      })
                    : entry;
                return (
                  <div key={comment.id} className="docComment">
                    <UserAvatar name={comment.author} />
                    <div>
                      <b>
                        {comment.author}
                        {comment.role && ' · ' + comment.role}
                      </b>
                      <p>{comment.text}</p>
                    </div>
                  </div>
                );
              })}
              <Field name="코멘트">
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </Field>
              <Button
                variant="outline"
                disabled={!comment.trim()}
                onClick={() => {
                  if (
                    !update({
                      comments: [
                        ...doc.comments,
                        {
                          id: crypto.randomUUID(),
                          author: profile.name,
                          role: '나',
                          text: comment.trim(),
                        },
                      ],
                    })
                  )
                    return;
                  setComment('');
                }}
              >
                등록
              </Button>
            </>
          )}
        </aside>
      </div>
      {message && (
        <p className="writeToast" role="status">
          {message}
        </p>
      )}
      {!!doc.history?.length && (
        <details>
          <summary>이전 반려 사유</summary>
          {doc.history.map((note, i) => (
            <p key={i}>{note}</p>
          ))}
        </details>
      )}
      <WorkspaceDialog
        className="text-center sm:max-w-[480px]"
        title="반려했어요"
        open={dialog === 'finished'}
        onOpenChange={() => setDialog('closed')}
      >
        <div className="successMark">✓</div>
        <p>작성자가 사유를 확인하고 문서를 수정할 수 있어요.</p>
        {doc.reason && <blockquote>{doc.reason}</blockquote>}
        <div className="actions">
          <Button variant="outline" onClick={() => setDialog('closed')}>
            문서 보기
          </Button>
          <Button asChild>
            <Link href={base + '/board'}>보드로 가기</Link>
          </Button>
        </div>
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
          <div className="writeReplaceCopy">
            <span className="writeTemplateLabel">
              {findTemplate(candidate)?.label ?? '내 템플릿'}
            </span>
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
        ) : (
          <div>
            <p>
              작성자가 수정할 수 있도록 사유를 남겨 주세요. 반려 사유는 문서와
              함께 전달돼요.
            </p>
            <div className="reasonChoices">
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
                      const line = note.replace(/ 필요$/, '') + '이 필요해요.';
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
            <Field name="반려 사유">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
            <small>{reason.length}자</small>
          </div>
        )}
        <div className="actions">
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
              edit ? findTemplate(candidate)?.usable === false : !reason.trim()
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
      </WorkspaceDialog>
      <WorkspaceDialog
        title="검토를 요청할까요?"
        open={dialog === 'request'}
        onOpenChange={() => setDialog('closed')}
      >
        <p>{doc.reviewer} 님에게 검토를 요청해요.</p>
        {requestError && <p role="alert">{requestError}</p>}
        <div className="actions">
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
        <div className="actions">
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
      </WorkspaceDialog>
    </Workspace>
  );
}

export function Documents(props: Parameters<typeof DocumentContent>[0]) {
  const product = useProduct();
  if (product)
    return (
      <ServerDocumentPage
        key={product.account.user!.id + '/' + props.space + '/' + props.id}
        {...props}
      />
    );
  if (!props.edit)
    return (
      <DocumentView
        key={props.space + '/' + props.id + '/' + (props.params.preview || '')}
        {...props}
      />
    );
  return (
    <DocumentContent
      key={props.space + '/' + props.id + '/' + props.edit}
      {...props}
    />
  );
}
