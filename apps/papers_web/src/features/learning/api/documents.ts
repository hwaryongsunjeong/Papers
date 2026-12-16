// 학습 로그 정형 문서(통합본·학부모용) 만들기.
// 기획서 v8: 정형 문서는 생성 즉시 승인되고 수정할 수 없다. 생성·저장·승인은 Document 서비스가 맡는다.
// 서버 계약이 없어 프리뷰에서는 부서 문서 저장소(브라우저 저장)에 확정 문서로 넣는다(과목 분석 리포트와 같은 방식).
import type { DepartmentDocument } from '@/features/department/schemas/board';
import type { PreviewIdentity } from '@/features/department/utils/identity';
import { num, sum, todayLabel } from '../utils/format';
import type { LearningReport } from '../utils/reports';

// DEFAULT: 기획서 v8 문서 제목 규칙.
export const learningDocumentTitle = (
  report: LearningReport,
  now = new Date(report.generatedAt),
) =>
  report.kind === 'lms_summary'
    ? `학습 로그 통합본 — ${todayLabel(now)}`
    : `${report.learnerId} 학습 리포트 — ${todayLabel(now)}`;

const dot = (iso: string) => iso.replaceAll('-', '.');

/** 칸반 카드·보고함·검색에 쓰는 한 줄 요약(문서 본문) */
export const learningDocumentBody = (report: LearningReport) =>
  report.kind === 'lms_summary'
    ? `${dot(report.range.from)} ~ ${dot(report.range.to)} · ${report.scope} · 학습자 ${num(report.learners.length)}명 · 학습 기록 ${num(sum(report.learners.map((l) => l.events)))}건`
    : report.summary;

/** 문서를 만든 뒤 띄우는 안내. 학부모용인데 동의가 없으면 전송이 막혔다고 덧붙인다. */
export const documentCreatedMessage = (report: LearningReport) =>
  `${learningDocumentTitle(report)}을(를) 만들었어요. 칸반 확정 열에 들어갔어요.` +
  (report.kind === 'lms_parent' && !report.consent
    ? ' 보호자 동의가 없어 학부모 전송은 막혀 있어요.'
    : '');

/** 서비스팀 직원·팀장만 만든다. 대표는 만들지 않는다(기획서 v8). */
export function learningReportDocument(
  identity: PreviewIdentity,
  report: LearningReport,
  id: string,
): DepartmentDocument | null {
  if (identity.role === 'ADMIN' || identity.department !== 'service')
    return null;
  return {
    id,
    department: 'service',
    kind: report.kind,
    learningReport: report,
    status: '확정',
    title: learningDocumentTitle(report),
    body: learningDocumentBody(report),
    author: identity.role === 'LEAD' ? '김민서' : '이서준',
    updatedAt: report.generatedAt,
    reason: '',
  };
}
