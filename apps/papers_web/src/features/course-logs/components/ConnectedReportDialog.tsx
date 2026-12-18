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
import { openCourseReport, confirmCourseReport } from '../api/reports-v2';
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
  const draft = useQuery({
    queryKey: ['document-v2', 'course-report-draft', session.user.id, courseId],
    // Keep an accepted draft request alive through StrictMode/remounts; the server caches its result.
    queryFn: () => openCourseReport(courseId, session),
    enabled: open && !createdId,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const save = useMutation({
    mutationFn: () => confirmCourseReport(draft.data!.draft_id, session),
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
          {draft.isFetching ? (
            <p
              role="status"
              className="py-16 text-center text-sm text-muted-foreground"
            >
              집계 데이터를 바탕으로 보고서를 생성하고 있어요…
            </p>
          ) : draft.isError ? (
            <div role="alert" className="py-8 text-sm">
              {draft.error.message}
              <Button
                variant="outline"
                className="ml-3"
                onClick={() => void draft.refetch()}
              >
                다시 시도
              </Button>
            </div>
          ) : draft.data ? (
            <>
              <CourseFreshness
                refreshedAt={draft.data.report_data.data.analytics.refreshed_at}
              />
              <LiveCourseReportDocument report={draft.data.report_data} />
            </>
          ) : null}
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
          {createdId ? (
            <Button onClick={() => router.push(`/documents/${createdId}`)}>
              <FileCheck2 size={15} />
              만든 문서 열기
            </Button>
          ) : (
            <Button
              onClick={() => save.mutate()}
              disabled={
                !draft.data ||
                draft.isFetching ||
                draft.isError ||
                save.isPending
              }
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
