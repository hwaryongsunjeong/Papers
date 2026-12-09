import type { DepartmentDocument } from '@/features/department/schemas/board';
import {
  readLabSnapshot,
  labReportSummary,
} from '@/features/ai-lab/utils/report';
export function reportExcerpt(doc: DepartmentDocument) {
  const lab = doc.kind === 'lab_report' ? readLabSnapshot(doc) : null;
  return lab
    ? labReportSummary(lab)
    : doc.body
        .replace(/^#+\s.*$/gm, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 150);
}
export function reportDate(value: string) {
  return new Date(value).toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
  });
}
