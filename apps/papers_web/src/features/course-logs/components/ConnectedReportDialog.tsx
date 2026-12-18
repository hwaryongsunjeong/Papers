'use client';
import { CourseFreshness } from './CourseFreshness';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileCheck2, Info } from 'lucide-react';
import { Button } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import {
  documentListKey,
  documentDetailKey,
} from '@/features/documents/api/documents-v2';
import { homeKey } from '@/features/home/api/home-v2';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  openCourseReport,
  readCourseReportJob,
  confirmCourseReport,
} from '../api/reports-v2';
import { LiveCourseReportDocument } from './CourseReportDocument';

export function ConnectedReportDialog({
  courseId,
  open,
  onOpenChange,
}: {
  courseId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const session = useAuthenticatedIdentity()!;
  const router = useRouter();
  const client = useQueryClient();
  const [createdId, setCreatedId] = useState<string | null>(null);
  const submission = useQuery({
    queryKey: ['document-v2', 'course-report-draft', session.user.id, courseId],
    queryFn: ({ signal }) => openCourseReport(courseId, session, signal),
    enabled: open && !createdId,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const initial = submission.isFetching ? undefined : submission.data;
  const pendingId =
    initial?.status === 'queued' || initial?.status === 'running'
      ? initial.job_id
      : undefined;
  const poll = useQuery({
    queryKey: ['document-v2', 'course-report-job', session.user.id, pendingId],
    queryFn: ({ signal }) => readCourseReportJob(pendingId!, signal),
    enabled: open && !!pendingId && !createdId && !submission.isError,
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: ({ state }) =>
      !state.error &&
      (state.data?.status === 'queued' || state.data?.status === 'running')
        ? 2000
        : false,
  });
  const job = pendingId ? (poll.data ?? initial) : initial;
  const draft = job?.status === 'ready' ? job.draft : undefined;
  const documentId =
    createdId ?? (job?.status === 'confirmed' ? job.document_id : null);
  const error =
    submission.error?.message ?? (pendingId ? poll.error?.message : undefined);
  const failure =
    job?.status === 'failed'
      ? job.error_code === 'REPORT_TOO_LARGE'
        ? '보고서가 너무 커요. 개선 기록 범위를 확인해 주세요.'
        : '보고서를 생성하지 못했어요. 다시 시도해 주세요.'
      : error;
  const save = useMutation({
    mutationFn: () => confirmCourseReport(draft!.draft_id, session),
    onSuccess: (doc) => {
      setCreatedId(doc.id);
      client.setQueryData(documentDetailKey(doc.id), doc);
      void client.invalidateQueries({ queryKey: documentListKey });
      void client.invalidateQueries({ queryKey: homeKey });
      router.push(`/documents/${doc.id}`);
    },
    retry: false,
  });
  return (
    <WorkspaceDialog
      open={open}
      onOpenChange={onOpenChange}
      title="분석 리포트 미리보기"
      className="sm:max-w-[920px]"
    >
      <div className="mt-4 rounded-xl bg-[#f4f4f6] p-2 sm:p-5">
        <div className="mx-auto max-w-[820px] rounded-lg bg-white px-5 py-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] sm:px-8 sm:py-8">
          {failure ? (
            <div role="alert" className="py-8 text-sm">
              {failure}
              <Button
                variant="outline"
                className="ml-3"
                onClick={() => void submission.refetch()}
              >
                다시 시도
              </Button>
            </div>
          ) : documentId ? (
            <p role="status" className="py-8 text-center text-sm">
              이미 확정된 보고서입니다. 만든 문서를 열어 주세요.
            </p>
          ) : draft ? (
            <>
              <CourseFreshness
                refreshedAt={draft.report_data.data.analytics.refreshed_at}
              />
              <LiveCourseReportDocument report={draft.report_data} />
            </>
          ) : (
            <div role="status" className="py-16 text-center text-sm">
              <p className="m-0 font-medium">
                {job?.status === 'queued'
                  ? '보고서 생성 순서를 기다리고 있어요.'
                  : job?.status === 'running'
                    ? '집계 데이터를 바탕으로 보고서를 작성하고 있어요.'
                    : '보고서 요청을 확인하고 있어요.'}
              </p>
              {pendingId && (
                <p className="mt-2 text-muted-foreground">
                  창을 닫아도 생성은 계속됩니다. 같은 강좌에서 다시 확인할 수
                  있어요.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      {save.isError && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {save.error.message}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Info size={13} />
          만들면 칸반 확정 열에 바로 들어가고, 수정할 수 없어요.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            닫기
          </Button>
          {documentId ? (
            <Button onClick={() => router.push(`/documents/${documentId}`)}>
              <FileCheck2 size={15} />
              만든 문서 열기
            </Button>
          ) : (
            <Button
              onClick={() => save.mutate()}
              disabled={!draft || !!failure || save.isPending}
            >
              <FileCheck2 size={15} />
              {save.isPending ? '저장 중…' : '문서로 만들기'}
            </Button>
          )}
        </div>
      </div>
    </WorkspaceDialog>
  );
}
