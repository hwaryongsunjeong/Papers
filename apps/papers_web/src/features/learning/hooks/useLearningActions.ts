'use client';
import { useRouter } from 'next/navigation';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { toast } from '@/store/toast-store';
import { previewLogRows } from '../__fixtures__/previewLearning';
import { documentCreatedMessage } from '../api/documents';
import { buildCsv, csvFileName } from '../utils/csv';
import { effectiveFilter, type LearningFilter } from '../utils/filters';
import type { LearningCalendar } from '../utils/format';
import type { LearningReport } from '../utils/reports';

/**
 * 통합본·학부모용 문서 만들기. 스냅샷을 칸반 확정 열에 넣고 문서 화면으로 간다(과목 분석 리포트와 같은 흐름).
 * 서버 모드 연결은 Document 계약이 생긴 뒤에 한다(계약 필요 문서 참고). 지금 서버 모드에서는 저장소가 안내만 띄운다.
 * 실패하면 대화상자의 선택값은 화면이 그대로 들고 있다(여기서 지우지 않는다).
 */
export function useCreateLearningReport() {
  const router = useRouter();
  const repository = useDepartmentDocuments();
  return (report: LearningReport) => {
    const id = repository.createLearningReport(report);
    if (!id) return null;
    toast.success(documentCreatedMessage(report));
    router.push(`/documents/${id}`);
    return id;
  };
}

/** 현재 필터 범위의 로그 행(프리뷰: 가짜 로그). 화면과 같은 필터(effectiveFilter)를 쓴다. */
export function learningCsvRows(filter: LearningFilter, cal: LearningCalendar) {
  const f = effectiveFilter(filter);
  return previewLogRows({
    startDate: cal.weeks[f.from].start,
    endDate: cal.weeks[f.to].end,
    device: f.device,
    learner: f.learner,
    track: f.track,
    level: f.level,
  });
}

/** 현재 필터 범위의 로그를 CSV로 내려받는다(프리뷰: 가짜 로그). 내려받은 행 수를 돌려준다. */
export function downloadLearningCsv(
  filter: LearningFilter,
  cal: LearningCalendar,
  now = new Date(),
) {
  const rows = learningCsvRows(filter, cal);
  const blob = new Blob([buildCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = csvFileName(now);
  link.click();
  URL.revokeObjectURL(url);
  return rows.length;
}
