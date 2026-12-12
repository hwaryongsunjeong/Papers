import type { DepartmentDocument } from '@/features/department/schemas/board';
import { readLabSnapshot } from '@/features/ai-lab/utils/report';

export type ServiceStatus = {
  department: 'service';
  /** 학습 로그 통합본 수 */
  summaries: number;
  latest: DepartmentDocument | null;
  /** 학부모용 리포트 수와 그중 확정(발송 준비)된 수 */
  parentReports: number;
  parentConfirmed: number;
};

export type LabStatus = {
  department: 'lab';
  reports: number;
  reviewing: number;
  latest: DepartmentDocument | null;
  /** 최근 보고서의 모델별 기본 정확도, 높은 순 */
  ranking: { name: string; accuracy: number }[];
};

const newest = (docs: DepartmentDocument[]) =>
  docs.reduce<DepartmentDocument | null>(
    (best, d) => (!best || d.updatedAt > best.updatedAt ? d : best),
    null,
  );

/** 홈 위젯 "부서 업무 현황": 부서 문서에서 부서 고유 업무만 골라 요약한다. */
export function departmentStatus(
  department: 'service' | 'lab',
  documents: DepartmentDocument[],
): ServiceStatus | LabStatus {
  if (department === 'service') {
    const summaries = documents.filter((d) => d.kind === 'lms_summary');
    const parents = documents.filter((d) => d.kind === 'lms_parent');
    return {
      department,
      summaries: summaries.length,
      latest: newest(summaries),
      parentReports: parents.length,
      parentConfirmed: parents.filter((d) => d.status === '확정').length,
    };
  }
  const reports = documents.filter((d) => d.kind === 'lab_report');
  const latest = newest(reports);
  const snapshot = latest ? readLabSnapshot(latest) : null;
  return {
    department,
    reports: reports.length,
    reviewing: reports.filter((d) => d.status === '검토').length,
    latest,
    ranking: (snapshot?.models ?? [])
      .map((m) => ({
        name: m.name.split(' · ')[0],
        accuracy: m.metrics.find((v) => v.name === '기본 정확도')?.value ?? 0,
      }))
      .sort((a, b) => b.accuracy - a.accuracy),
  };
}
