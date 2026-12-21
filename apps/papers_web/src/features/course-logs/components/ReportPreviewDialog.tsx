'use client';
import { CourseFreshness } from './CourseFreshness';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileCheck2, Info } from 'lucide-react';
import { Button } from '@/components/ui';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import type { CourseLog, Improvement } from '../types';
import { createCourseSnapshot } from '../utils/report';
import { CourseReportDocument } from './CourseReportDocument';

/**
 * 분석 리포트 미리보기 → 문서로 만들기.
 * 문서는 생성 즉시 칸반 확정 열에 들어가고 수정할 수 없다. 미리보기와 문서는 같은 화면이다.
 */
export function ReportPreviewDialog({
  open,
  onOpenChange,
  course,
  all,
  improvements,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  course: CourseLog;
  all: CourseLog[];
  improvements: Improvement[];
}) {
  const router = useRouter();
  const repository = useDepartmentDocuments();
  const [createdId, setCreatedId] = useState<string | null>(null);
  // 열 때마다 그 시점 숫자로 스냅샷을 만든다. 문서로 만들면 이 값이 그대로 저장된다.
  const report = useMemo(
    () => (open ? createCourseSnapshot(course, all, improvements) : null),
    [open, course, all, improvements],
  );
  const create = () => {
    if (!report) return;
    const id = repository.createCourseReport(report);
    if (!id) return;
    setCreatedId(id);
  };
  return (
    <WorkspaceDialog
      reportFooter={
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
              <Button onClick={create} disabled={!report}>
                <FileCheck2 size={15} />
                생성하기
              </Button>
            )}
          </div>
        </div>
      }
      open={open}
      onOpenChange={onOpenChange}
      title="분석 리포트 미리보기"
      className="sm:max-w-[920px]"
    >
      <div className="mt-4 rounded-xl bg-[#f4f4f6] p-2 sm:p-5">
        <div className="mx-auto max-w-[820px] rounded-lg bg-white px-5 py-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] sm:px-8 sm:py-8">
          {course.refreshed_at && (
            <CourseFreshness refreshedAt={course.refreshed_at} />
          )}
          {report && <CourseReportDocument report={report} />}
        </div>
      </div>
    </WorkspaceDialog>
  );
}
