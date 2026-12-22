'use client';
import { Paper } from '@/features/learning/components/ReportParts';
import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { CourseAnalytics } from '@papers/schemas';
import { Button } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { documentListKey } from '@/features/documents/api/documents-v2';
import { homeKey } from '@/features/home/api/home-v2';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  createAutomaticReport,
  ReportJobFailed,
} from '@/features/documents/api/automatic-reports';
import { LiveCourseCover } from './LiveCourseCover';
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
  const requests = useRef(new Map<string, string>());
  const save = useMutation({
    retry: false,
    mutationFn: async () => {
      const track_id = data.course.track_id;
      const request_id = requests.current.get(track_id) ?? crypto.randomUUID();
      requests.current.set(track_id, request_id);
      try {
        const result = await createAutomaticReport(
          { kind: 'lms_course', period: 'd30', track_id, request_id },
          session,
        );
        requests.current.delete(track_id);
        return result.document_id;
      } catch (error) {
        if (error instanceof ReportJobFailed) requests.current.delete(track_id);
        throw error;
      }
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
                ? '검토 문서로 등록했어요.'
                : save.isPending
                  ? '보고서를 작성하고 있어요. 이 창을 닫아도 작업은 계속됩니다.'
                  : '집계와 개선 기록을 바탕으로 작성해 칸반 검토 열에 등록합니다.')}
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
      <div className="mt-4">
        <Paper>
          <article
            className="@container/report grid min-w-0 grid-cols-1 gap-8 break-keep [overflow-wrap:anywhere]"
            data-course-report
          >
            <LiveCourseCover data={data} />
            <div className="@container/analysis grid min-w-0 grid-cols-1 gap-8">
              <CourseFreshness refreshedAt={data.refreshed_at} />
              <CourseMetrics data={data} preview />
            </div>
          </article>
        </Paper>
      </div>
    </WorkspaceDialog>
  );
}
