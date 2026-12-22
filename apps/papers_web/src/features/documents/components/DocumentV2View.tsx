'use client';
import {
  courseReportDataSchema,
  learningReportDataSchema,
} from '@papers/schemas';
import { ParentMailActions } from './ParentMailActions';
import { DocumentExportActions } from './DocumentExportActions';
import { ParentReportDocument } from '@/features/learning/components/ParentReportDocument';
import { SummaryReportDocument } from '@/features/learning/components/SummaryReportDocument';
import { LiveCourseReportDocument } from '@/features/course-logs/components/CourseReportDocument';
import { LabReportDocument } from '@/features/ai-lab/components/LabReportDocument';
import { parseV2LabReport } from '@/features/ai-lab/utils/report';
import {
  WorkspaceEditorSplit,
  WorkspaceDocumentStage,
  WorkspacePaper,
  WorkspacePanel,
} from '@/features/workspace/components/WorkspacePrimitives';
import { WorkspaceDocumentToolbar } from '@/features/workspace/components/WorkspacePrimitives2';
import {
  EditorSidebarFrame,
  EditorSidebarContent,
} from '@/features/editor/components/EditorLayout';
import { Surface } from '@/features/workspace/components/styles';
import {
  DocumentReadHeader,
  DocumentBreadcrumb,
  DocumentHeaderActions,
  DocumentStatus,
  DocumentMetadata,
  DocumentReadLayout,
  DocumentReadStage,
  DocumentReadPaper,
  DocumentTypeBadge,
} from './DocumentReadLayout';
import { homeKey } from '@/features/home/api/home-v2';
import Link from 'next/link';
import { editorDocumentBody } from '@/features/editor/utils/documentBody';
import { LibraryV2 } from '@/features/catalog/components/LibraryV2';
import type { EditorActions } from '@/features/editor/components/RichEditor';
import { DocumentPersonalActions } from './DocumentPersonalActions';
import { DocumentActivity } from './DocumentActivity';
import { notificationKey } from '../api/feeds-v2';
import { DocumentWorkflowActions } from './DocumentWorkflowActions';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  updateDocumentRequestSchema,
  type DocumentDetail,
  type DocumentBlock,
} from '@papers/schemas';
import { ArrowLeft, Pencil, Save } from 'lucide-react';
import {
  Button,
  Input,
  FormSelect,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { StatusPanel } from '@/components/common/StatusPanel';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { useUnsavedNavigation } from '@/features/department/hooks/useUnsavedNavigation';
import { departmentName } from '@/features/department/utils/identity';
import { kindLabels } from '@/features/department/schemas/board';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import type { EditorBlock } from '@/features/editor/components/editorSchema';
import { documentContent } from '@/features/editor/utils/editorContent';
import { V2ApiError } from '@/lib/api/v2-client';
import {
  documentDetailKey,
  documentListKey,
  readDocumentV2,
  updateDocumentV2,
} from '../api/documents-v2';
const stage = {
  draft: '작성',
  review: '검토',
  confirmed: '확정',
  rejected: '반려',
} as const;
const content = (blocks: DocumentBlock[] | null) =>
  documentContent((blocks ?? []) as EditorBlock[]);
function DocumentDraft({
  initial,
  onClose,
  onSaved,
  reload,
}: {
  initial: DocumentDetail;
  onClose: () => void;
  onSaved: (doc: DocumentDetail) => void;
  reload: () => void;
}) {
  const session = useAuthenticatedIdentity()!;
  const editorActions = useRef<EditorActions | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [base, setBase] = useState(initial);
  const [title, setTitle] = useState(initial.title);
  const [priority, setPriority] = useState(initial.priority);
  const [blocks, setBlocks] = useState(initial.body ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const pending = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const dirty =
    title !== base.title ||
    priority !== base.priority ||
    JSON.stringify(blocks) !== JSON.stringify(base.body ?? []);
  const navigation = useUnsavedNavigation(dirty || busy, () => false, onClose);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  return (
    <Surface
      data-view="문서 작성"
      data-document-view="write"
      className="m-0 flex min-h-0 flex-1 flex-col"
    >
      <DocumentReadHeader className="justify-between @max-[700px]/workspace:flex @max-[700px]/workspace:flex-wrap">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => navigation.request(onClose)}
        >
          보기로 돌아가기
        </Button>
        <div className="flex items-center gap-3">
          <span role="status" className="text-xs text-muted-foreground">
            {dirty ? '저장하지 않은 변경' : '저장됨'}
          </span>
          <Button
            disabled={busy || conflict || !dirty}
            onClick={async () => {
              if (pending.current) return;
              const parsed = updateDocumentRequestSchema.safeParse({
                title,
                priority,
                body: blocks,
                version: base.version,
              });
              if (!parsed.success) {
                setError(parsed.error.issues[0].message);
                return;
              }
              pending.current = true;
              setBusy(true);
              setError('');
              try {
                const updated = await updateDocumentV2(
                  base.id,
                  parsed.data,
                  session,
                );
                setBase(updated);
                setTitle(updated.title);
                setPriority(updated.priority);
                setBlocks(updated.body ?? []);
                onSaved(updated);
              } catch (error) {
                setError(
                  error instanceof Error ? error.message : '저장하지 못했어요.',
                );
                if (
                  error instanceof V2ApiError &&
                  ['VERSION_CONFLICT', 'DOCUMENT_LOCKED'].includes(error.code)
                )
                  setConflict(true);
              } finally {
                pending.current = false;
                setBusy(false);
              }
            }}
          >
            <Save size={16} />
            {busy ? '저장 중…' : '저장'}
          </Button>
        </div>
      </DocumentReadHeader>
      {error && (
        <p
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="rounded-xl bg-rose-50 p-4 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {conflict && (
        <div className="rounded-xl bg-amber-50 p-4 text-sm">
          <p>
            입력한 내용은 유지되어 있어요. 최신 문서를 불러오면 현재 입력을
            버립니다.
          </p>
          <Button variant="outline" onClick={() => navigation.request(reload)}>
            최신 문서 불러오기
          </Button>
        </div>
      )}
      <WorkspaceEditorSplit>
        <div className="editorSplit grid">
          <WorkspaceDocumentStage>
            <div className="documentStage">
              <WorkspaceDocumentToolbar>
                <div id="document-toolbar" />
              </WorkspaceDocumentToolbar>
              <WorkspacePaper>
                <article className="paper">
                  <div className="mb-6 flex flex-wrap items-end gap-4">
                    <label className="grid flex-1 gap-2 text-sm">
                      문서 제목
                      <Input
                        value={title}
                        maxLength={120}
                        disabled={busy || conflict}
                        onChange={(event) => setTitle(event.target.value)}
                      />
                    </label>
                  </div>
                  <DynamicEditor
                    actionsRef={editorActions}
                    {...content(blocks)}
                    editable={!busy && !conflict}
                    toolbar={!conflict}
                    onChange={(change) => {
                      try {
                        setBlocks(
                          editorDocumentBody(
                            change.sections?.flatMap(
                              (section) => section.blocks,
                            ) ?? [],
                          ),
                        );
                        return true;
                      } catch (error) {
                        setError(
                          error instanceof Error
                            ? error.message
                            : '본문을 확인해 주세요.',
                        );
                        return false;
                      }
                    }}
                  />
                </article>
              </WorkspacePaper>
            </div>
          </WorkspaceDocumentStage>
          <WorkspacePanel>
            <EditorSidebarFrame>
              <aside className="panel writeSidebar" aria-label="문서 작성 도구">
                <EditorSidebarContent>
                  <div data-tab="개요">
                    <h2 className="text-sm font-semibold">개요</h2>
                    <div className="mt-5 grid gap-5">
                      <p className="text-sm text-muted-foreground">
                        작성자 {base.author.name}
                      </p>
                      <label className="grid gap-2 text-sm">
                        우선순위
                        <FormSelect
                          value={priority ?? ''}
                          disabled={busy || conflict}
                          onValueChange={(value) =>
                            setPriority(
                              value === ''
                                ? null
                                : (value as 'high' | 'normal' | 'low'),
                            )
                          }
                        >
                          <option value="">없음</option>
                          <option value="high">높음</option>
                          <option value="normal">보통</option>
                          <option value="low">낮음</option>
                        </FormSelect>
                      </label>
                      <Button
                        variant="outline"
                        disabled={busy || conflict}
                        onClick={() => setLibraryOpen(true)}
                      >
                        블록 라이브러리
                      </Button>
                    </div>
                  </div>
                </EditorSidebarContent>
              </aside>
            </EditorSidebarFrame>
          </WorkspacePanel>
        </div>
      </WorkspaceEditorSplit>
      <Dialog
        open={libraryOpen && !busy && !conflict}
        onOpenChange={setLibraryOpen}
      >
        <DialogContent className="max-w-[1200px] sm:max-w-[90vw] max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>블록 라이브러리</DialogTitle>
            <DialogDescription>
              문서에 삽입할 블록을 선택하세요.
            </DialogDescription>
          </DialogHeader>
          <LibraryV2
            kind="block"
            onInsert={(inserted) => {
              editorActions.current?.insert(inserted as EditorBlock[]);
              setLibraryOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
      <Dialog
        open={navigation.open}
        onOpenChange={(open) => {
          if (!open && !busy) navigation.cancel();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>저장하지 않은 변경을 버릴까요?</DialogTitle>
            <DialogDescription>
              현재 입력한 내용을 버리고 이동합니다.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={navigation.cancel}>
              계속 작성
            </Button>
            <Button disabled={busy} onClick={() => navigation.leave(false)}>
              변경 버리기
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Surface>
  );
}
export function DocumentV2View({ id }: { id: string }) {
  const session = useAuthenticatedIdentity()!;
  const client = useQueryClient();
  const query = useQuery({
    queryKey: documentDetailKey(id),
    queryFn: ({ signal }) => readDocumentV2(id, signal),
    retry: false,
  });
  const [editing, setEditing] = useState<DocumentDetail | null>(null);
  const saved = (doc: DocumentDetail) => {
    client.setQueryData(documentDetailKey(id), doc);
    void client.invalidateQueries({ queryKey: documentListKey });
    void client.invalidateQueries({ queryKey: homeKey });
    void client.invalidateQueries({
      queryKey: ['private', 'document-feed', 'v2', id],
    });
    void client.invalidateQueries({ queryKey: notificationKey });
  };
  if (editing)
    return (
      <DocumentDraft
        initial={editing}
        onClose={() => setEditing(null)}
        onSaved={saved}
        reload={() => {
          setEditing(null);
          void query.refetch();
        }}
      />
    );
  if (query.isPending) return <PageSkeleton variant="document" />;
  if (query.isError) {
    if (query.error instanceof V2ApiError && query.error.status === 404)
      return (
        <StatusPanel
          restricted
          title="문서를 열 수 없어요"
          description="문서가 삭제되었거나 이 문서를 볼 권한이 없어요."
        />
      );
    return (
      <div role="alert" className="p-6">
        <p>{query.error.message}</p>
        <Button onClick={() => void query.refetch()}>다시 불러오기</Button>
      </div>
    );
  }
  const doc = query.data;
  const learning = learningReportDataSchema.safeParse(doc.report_data);
  const report =
    learning.success && learning.data.kind === doc.kind ? learning.data : null;
  const labReport =
    doc.kind === 'lab_report'
      ? parseV2LabReport(doc.report_data, doc.body)
      : null;
  return (
    <Surface
      data-view="문서 열람"
      data-document-view="read"
      className="m-0 flex min-h-0 flex-1 flex-col"
    >
      <DocumentReadHeader>
        <Button variant="ghost" asChild>
          <Link
            href={
              session.user.role === 'ADMIN'
                ? '/reports'
                : `/departments/${doc.department_key}/board`
            }
          >
            <ArrowLeft size={16} />
            목록
          </Link>
        </Button>
        <DocumentBreadcrumb aria-label="문서 위치">
          <span>{departmentName[doc.department_key]}</span>
          <span>/</span>
          <strong>{doc.title}</strong>
        </DocumentBreadcrumb>
        <DocumentStatus data-status={stage[doc.status]}>
          {stage[doc.status]}
        </DocumentStatus>
        <DocumentMetadata>{doc.author.name}</DocumentMetadata>
        <DocumentHeaderActions>
          {doc.editable && (
            <Button className="ml-auto" onClick={() => setEditing(doc)}>
              <Pencil size={16} />
              수정
            </Button>
          )}
          {(doc.kind === 'general' || doc.status === 'confirmed') && (
            <>
              <ParentMailActions
                key={`mail:${doc.id}:${doc.version}`}
                document={doc}
              />
              <DocumentExportActions
                key={`${doc.id}:${doc.version}`}
                document={doc}
              />
            </>
          )}
          <DocumentPersonalActions key={`personal:${doc.id}`} document={doc} />
          <DocumentWorkflowActions
            key={`workflow:${doc.id}`}
            document={doc}
            onChanged={saved}
            reload={() => query.refetch()}
          />
        </DocumentHeaderActions>
      </DocumentReadHeader>
      <DocumentReadLayout>
        <DocumentReadStage>
          <DocumentReadPaper>
            {labReport ? (
              <LabReportDocument
                doc={{
                  title: doc.title,
                  body: '',
                  updatedAt: doc.updated_at,
                  author: doc.author.name,
                  labReport,
                }}
              />
            ) : (
              <>
                <DocumentTypeBadge>{kindLabels[doc.kind]}</DocumentTypeBadge>
                <h1 className="mb-3 text-2xl font-bold sm:text-3xl">
                  {doc.title}
                </h1>
                <p className="mb-8 text-sm text-muted-foreground">
                  {doc.author.name} ·{' '}
                  {new Date(doc.updated_at).toLocaleString('ko-KR', {
                    timeZone: 'Asia/Seoul',
                  })}{' '}
                  수정
                </p>
                {doc.kind === 'lms_course' &&
                courseReportDataSchema.safeParse(doc.report_data).success ? (
                  <LiveCourseReportDocument
                    report={courseReportDataSchema.parse(doc.report_data)}
                  />
                ) : report?.kind === 'lms_summary' ? (
                  <SummaryReportDocument report={report} />
                ) : report?.kind === 'lms_parent' ? (
                  <ParentReportDocument report={report} />
                ) : doc.kind === 'general' ||
                  (doc.kind === 'lab_report' && (doc.body?.length ?? 0) > 0) ? (
                  <DynamicEditor {...content(doc.body)} editable={false} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    자동 생성 보고서는 수정할 수 없어요.
                  </p>
                )}
              </>
            )}
          </DocumentReadPaper>
        </DocumentReadStage>
        <aside className="min-w-0 overflow-y-auto border-l border-border p-5">
          <dl className="grid gap-2 text-sm text-muted-foreground">
            <div>
              우선순위:{' '}
              {doc.priority === 'high'
                ? '높음'
                : doc.priority === 'low'
                  ? '낮음'
                  : doc.priority === 'normal'
                    ? '보통'
                    : '없음'}
            </div>
            <div>
              리뷰어:{' '}
              {doc.reviewer?.name ??
                (doc.kind === 'general' ? '미지정' : '부서 팀장')}
            </div>
            <div>
              참조자: {doc.cc.map((person) => person.name).join(', ') || '없음'}
            </div>
          </dl>
          {doc.kind !== 'general' && doc.status === 'review' && (
            <p className="my-3 rounded-xl bg-muted p-4 text-sm leading-6">
              자동 생성된 보고서입니다. 부서 팀장이 검토 후 확정하거나 반려할 수
              있습니다. 확정 후 내보내기가 가능합니다.
            </p>
          )}
          <DocumentActivity
            key={doc.id + ':' + doc.version}
            id={doc.id}
            authorId={doc.author.id}
          />
          {doc.rejection_reason && (
            <p className="rounded-xl bg-amber-50 p-4 text-sm">
              반려 사유: {doc.rejection_reason}
            </p>
          )}
        </aside>
      </DocumentReadLayout>
    </Surface>
  );
}
