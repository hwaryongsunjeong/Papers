'use client';
import type { DepartmentDocument } from '@/features/department/schemas/board';
import { readCourseSnapshot } from '../utils/report';
import { CourseReportDocument } from './CourseReportDocument';

/** 문서 뷰어용: 저장된 스냅샷이 깨졌으면 본문 요약만 보여 준다 */
export function CourseReportView({ doc }: { doc: DepartmentDocument }) {
  const report = readCourseSnapshot(doc);
  if (!report)
    return (
      <section className="rounded-2xl bg-[#f6f2ee] p-7">
        <p className="m-0 text-xs font-semibold text-primary">
          과목 분석 리포트
        </p>
        <h2 className="mt-4 text-2xl font-bold">{doc.title}</h2>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          {doc.body}
        </p>
      </section>
    );
  return <CourseReportDocument report={report} />;
}
