'use client';
import type { DepartmentDocument } from '@/features/department/schemas/board';
import { readLearningSnapshot } from '../utils/reports';
import { ParentReportDocument } from './ParentReportDocument';
import { SummaryReportDocument } from './SummaryReportDocument';

/** 문서 뷰어·대표 보고함용: 저장된 데이터가 없거나 예전 모양이거나 종류가 다르면 본문 요약만 보여 준다 */
export function LearningReportView({ doc }: { doc: DepartmentDocument }) {
  const report = readLearningSnapshot(doc);
  if (report?.kind === 'lms_summary' && doc.kind === 'lms_summary')
    return <SummaryReportDocument report={report} />;
  if (report?.kind === 'lms_parent' && doc.kind === 'lms_parent')
    return <ParentReportDocument report={report} />;
  return (
    <section className="rounded-2xl bg-[#f6f2ee] p-7">
      <p className="m-0 text-xs font-semibold text-primary">
        {doc.kind === 'lms_parent' ? '학부모용 리포트' : '학습 로그 통합본'}
      </p>
      <h2 className="mt-4 text-2xl font-bold">{doc.title}</h2>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">{doc.body}</p>
    </section>
  );
}
