'use client';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { DocumentV2View } from '@/features/documents/components/DocumentV2View';
import { formatDay } from '@/lib/utils';
import { LabReportDocument } from '@/features/ai-lab/components/LabReportDocument';
import { CourseReportView } from '@/features/course-logs/components/CourseReportView';
import { LearningReportView } from '@/features/learning/components/LearningReportView';
import { PageSkeleton } from '@/components/common/PageSkeleton';

import Link from 'next/link';
import { Surface } from '@/features/workspace/components/styles';
import { ArrowLeft, Pencil } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { useDepartmentViewer } from '../hooks/useDepartmentViewer';
import { departmentName } from '../utils/identity';
import { DepartmentDocumentEditor } from './DepartmentDocumentEditor';
import {
  DocumentReadHeader,
  DocumentBreadcrumb,
  DocumentHeaderActions,
  DocumentReadLayout,
  DocumentReadStage,
  DocumentReadPaper,
  DocumentTypeBadge,
  DocumentStatus,
  DocumentMetadata,
} from '@/features/documents/components/DocumentReadLayout';
import { DocumentComments } from '@/features/documents/components/DocumentComments';
import { StatusPanel } from '@/components/common/StatusPanel';
import { kindLabels } from '../schemas/board';
export function DepartmentDocumentViewer({ id }: { id: string }) {
  const session = useAuthenticatedIdentity();
  return session ? (
    <DocumentV2View id={id} />
  ) : (
    <PreviewDepartmentDocumentViewer id={id} />
  );
}
function PreviewDepartmentDocumentViewer({ id }: { id: string }) {
  const model = useDepartmentViewer(id);
  const { doc, identity } = model;
  if (!model.ready) return <PageSkeleton variant="document" />;
  if (!doc)
    return (
      <StatusPanel
        restricted
        title="문서를 열 수 없어요"
        description="문서가 삭제되었거나, 이 문서를 볼 수 있는 권한이 없어요."
        hint="같은 부서의 문서와 확정된 보고만 열 수 있어요. 필요하다면 문서 작성자나 팀장에게 공유를 요청해 주세요."
      />
    );
  const showComments = identity.role !== 'ADMIN' && doc.status !== '확정';
  return (
    <Surface
      data-view={model.editing ? '문서 작성' : '문서 열람'}
      data-document-view={model.editing ? 'write' : 'read'}
      className="m-0 flex min-h-0 flex-1 flex-col"
    >
      <DocumentReadHeader>
        <Link
          href={
            identity.role === 'ADMIN'
              ? '/reports'
              : `/departments/${doc.department}/board`
          }
          aria-label="보드로 돌아가기"
          className="grid size-9 shrink-0 place-items-center rounded-xl text-muted-foreground"
        >
          <ArrowLeft size={16} />
        </Link>
        <DocumentBreadcrumb aria-label="문서 위치">
          <Link
            href={
              identity.role === 'ADMIN'
                ? '/reports'
                : `/departments/${doc.department}/board`
            }
          >
            {departmentName[doc.department]}{' '}
            {identity.role === 'ADMIN' ? '보고함' : '칸반'}
          </Link>
          <span>/</span>
          <strong>{model.editing ? '문서 작성' : doc.title}</strong>
        </DocumentBreadcrumb>
        <DocumentStatus data-status={doc.status}>{doc.status}</DocumentStatus>
        <DocumentMetadata>
          {doc.author} · {formatDay(doc.updatedAt)}
        </DocumentMetadata>
        <DocumentHeaderActions>
          {model.editing ? (
            <>
              <span
                role="status"
                className="self-center text-xs text-muted-foreground"
              >
                {model.dirty ? '저장하지 않은 변경사항' : '저장됨'}
              </span>
              <Button onClick={model.save}>저장</Button>
              <Button variant="outline" onClick={model.finish}>
                편집 마치기
              </Button>
            </>
          ) : (
            <>
              {model.canEdit && (
                <Button variant="outline" onClick={model.beginEdit}>
                  <Pencil size={14} />
                  수정
                </Button>
              )}
              {doc.kind !== 'general' && identity.role !== 'ADMIN' && (
                <span title="자동 생성 문서는 수정할 수 없어요.">
                  <Button variant="outline" disabled>
                    수정 불가
                  </Button>
                </span>
              )}
              {identity.role !== 'ADMIN' &&
                doc.kind === 'general' &&
                ['작성', '반려'].includes(doc.status) && (
                  <Button onClick={() => model.changeStatus('검토')}>
                    {doc.status === '반려' ? '다시 검토 요청' : '검토 요청'}
                  </Button>
                )}
              {identity.role === 'LEAD' && doc.status === '검토' && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => model.setRejecting(true)}
                  >
                    반려
                  </Button>
                  <Button onClick={() => model.changeStatus('확정')}>
                    승인
                  </Button>
                </>
              )}
            </>
          )}
        </DocumentHeaderActions>
      </DocumentReadHeader>
      {model.error && (
        <p role="alert" className="px-6 py-3 text-sm text-destructive">
          {model.error}
        </p>
      )}
      {model.editing ? (
        <DepartmentDocumentEditor model={model} />
      ) : (
        <DocumentReadLayout hasSidebar={showComments}>
          <DocumentReadStage>
            <DocumentReadPaper aria-label="문서 보고서">
              {doc.kind === 'lab_report' ? (
                <LabReportDocument doc={doc} />
              ) : doc.kind === 'lms_course' ? (
                <CourseReportView doc={doc} />
              ) : doc.kind === 'lms_summary' || doc.kind === 'lms_parent' ? (
                <LearningReportView doc={doc} />
              ) : (
                <>
                  <DocumentTypeBadge>{kindLabels[doc.kind]}</DocumentTypeBadge>
                  <h2>{doc.title}</h2>
                  <DynamicEditor
                    key={doc.id}
                    body={doc.body}
                    sections={doc.sections}
                  />
                </>
              )}
            </DocumentReadPaper>
          </DocumentReadStage>
          {showComments && (
            <DocumentComments
              doc={{
                ...doc,
                priority: doc.priority ?? '보통',
                reviewer: doc.reviewer ?? '',
                cc: doc.cc ?? [],
                comments: doc.comments ?? [],
              }}
              space={doc.department}
              id={doc.id}
              author={doc.author}
              reviewer={doc.reviewer || '김민서'}
              save={model.saveComments}
              currentViewer={{
                name: identity.role === 'LEAD' ? '김민서' : '이서준',
                role:
                  doc.author ===
                  (identity.role === 'LEAD' ? '김민서' : '이서준')
                    ? '작성자'
                    : identity.role === 'LEAD'
                      ? '리뷰어'
                      : '참조자',
                readOnly:
                  identity.role !== 'LEAD' &&
                  doc.author !== '이서준' &&
                  !doc.cc?.includes('이서준'),
              }}
            />
          )}
        </DocumentReadLayout>
      )}
      <Dialog
        open={model.navigation.open}
        onOpenChange={(open) => {
          if (!open) model.navigation.cancel();
        }}
      >
        <DialogContent
          motion="quick-pop"
          className="border-none p-7 gap-6 sm:max-w-[380px]"
        >
          <DialogHeader className="gap-1.5">
            <DialogTitle className="text-3xl text-center">
              작성을 그만둘까요?
            </DialogTitle>
            <DialogDescription className="text-md text-center">
              저장되지 않은 내용이 있어요.
            </DialogDescription>
          </DialogHeader>
          {model.error && <p role="alert">{model.error}</p>}
          <div className="flex justify-center gap-2">
            <Button
              className="flex-1"
              variant="outline"
              onClick={model.navigation.cancel}
            >
              닫기
            </Button>
            <Button
              className="flex-1"
              onClick={() => model.navigation.leave(false)}
            >
              그만두기
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={model.rejecting} onOpenChange={model.setRejecting}>
        <DialogContent className="rounded-xl">
          <DialogHeader>
            <DialogTitle>문서를 반려할까요?</DialogTitle>
            <DialogDescription>
              {doc.kind === 'general'
                ? '작성자가 보완할 내용을 알려 주세요. 문서는 반려 칸으로 이동하며 사유가 함께 전달됩니다.'
                : '반려 사유를 남겨 주세요. 자동 보고서는 수정할 수 없어 새로 생성해야 합니다.'}
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              model.changeStatus('반려');
            }}
          >
            <label className="grid gap-2 text-sm">
              반려 사유
              <textarea
                className="min-h-28 rounded-xl border border-input p-3"
                value={model.reason}
                onChange={(e) => model.setReason(e.target.value)}
                required
                autoFocus
              />
            </label>
            {model.error && <p role="alert">{model.error}</p>}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => model.setRejecting(false)}
              >
                취소
              </Button>
              <Button type="submit">반려</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Surface>
  );
}
