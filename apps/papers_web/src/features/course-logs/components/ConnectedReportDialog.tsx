'use client';
import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { CourseAnalytics } from '@papers/schemas';
import { Button } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import {
  documentDetailKey,
  documentListKey,
} from '@/features/documents/api/documents-v2';
import { homeKey } from '@/features/home/api/home-v2';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  openCourseReport,
  readCourseReportJob,
  confirmCourseReport,
} from '../api/reports-v2';
import { CourseMetrics } from './CourseMetrics';
import { CourseFreshness } from './CourseFreshness';

export function ConnectedReportDialog({
  data,
  open,
  onOpenChange,
}: {
  data: CourseAnalytics;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const session = useAuthenticatedIdentity()!;
  const client = useQueryClient(),
    router = useRouter();
  const lock = useRef(false);
  const save = useMutation({
    retry: false,
    mutationFn: async () => {
      let job = await openCourseReport(data.course.track_id, session);
      const deadline = Date.now() + 600000;
      while (job.status === 'queued' || job.status === 'running') {
        if (Date.now() > deadline)
          throw new Error(
            '생성 상태 확인이 지연되고 있어요. 다시 시도하면 기존 요청을 확인합니다.',
          );
        await new Promise((resolve) => setTimeout(resolve, 2000));
        job = await readCourseReportJob(job.job_id);
      }
      if (job.status === 'confirmed') return job.document_id;
      if (job.status !== 'ready')
        throw new Error(
          job.status === 'failed' && job.error_code === 'REPORT_TOO_LARGE'
            ? '개선 기록의 범위를 줄여 주세요.'
            : '보고서를 생성하지 못했어요. 다시 시도해 주세요.',
        );
      const doc = await confirmCourseReport(job.draft.draft_id, session);
      client.setQueryData(documentDetailKey(doc.id), doc);
      return doc.id;
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: documentListKey });
      void client.invalidateQueries({ queryKey: homeKey });
    },
    onSettled: () => {
      lock.current = false;
    },
  });
  return (
    <WorkspaceDialog
      title="강좌 분석 보고서 미리보기"
      open={open}
      onOpenChange={onOpenChange}
      reportFooter={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            role={save.isError ? 'alert' : 'status'}
            className="text-xs text-muted-foreground"
          >
            {save.error?.message ??
              (save.data
                ? '칸반에 등록했어요.'
                : save.isPending
                  ? '보고서를 작성하고 있어요. 이 창을 닫아도 작업은 계속됩니다.'
                  : '집계와 개선 기록을 바탕으로 작성해 칸반 확정 열에 등록합니다.')}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              닫기
            </Button>
            {save.data ? (
              <Button onClick={() => router.push('/documents/' + save.data)}>
                문서 열기
              </Button>
            ) : (
              <Button
                disabled={save.isPending}
                onClick={() => {
                  if (!lock.current) {
                    lock.current = true;
                    save.mutate();
                  }
                }}
              >
                {save.isPending
                  ? '생성 중…'
                  : save.isError
                    ? '다시 시도'
                    : '생성하기'}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <article className="@container/analysis mt-4 grid gap-5 rounded-xl bg-background p-5">
        <div>
          <h3 className="m-0 text-lg font-semibold">{data.course.title}</h3>
          <CourseFreshness refreshedAt={data.refreshed_at} />
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <span>최근 30일</span>
          <span>수강 {data.course.cohort_learners}명</span>
          <span>완강 {data.course.completed_learners}명</span>
          <span>퀴즈 제출 {data.course.quiz_attempts}회</span>
        </div>
        <CourseMetrics data={data} preview />
      </article>
    </WorkspaceDialog>
  );
}
