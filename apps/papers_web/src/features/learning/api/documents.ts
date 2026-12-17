// 학습 로그 정형 문서(통합본·학부모용) 만들기.
// 기획서 v8: 정형 문서는 생성 즉시 승인되고 수정할 수 없다. 생성·저장·승인은 Document 서비스가 맡는다
// (`POST /v2/reports/learning`, ADR-20261216-learning-report-generation). 웹 버튼과 서버 API 연결은 별도 작업이라,
// 프리뷰에서는 서버와 같은 모양의 데이터(report_data)를 부서 문서 저장소(브라우저 저장)에 확정 문서로 넣는다.
import type { LearningReportData } from '@papers/schemas';
import type { DepartmentDocument } from '@/features/department/schemas/board';
import type { PreviewIdentity } from '@/features/department/utils/identity';
import { num } from '../utils/format';
import { periodName, reportDate, reportPeriodText } from '../utils/reports';

/** 서버 문서 제목과 같은 규칙(apps/document reports/render.ts): 생성일은 한국 시간 */
export const learningDocumentTitle = (report: LearningReportData) =>
  report.kind === 'lms_summary'
    ? `학습 로그 통합본 — ${reportDate(report.data.generated_at)}`
    : `${report.data.learner.name.slice(0, 90)} 학습 리포트 — ${reportDate(report.data.generated_at)}`;

/** 칸반 카드·보고함·검색에 쓰는 한 줄 요약(프리뷰 문서 본문) */
export const learningDocumentBody = (report: LearningReportData) =>
  report.kind === 'lms_summary'
    ? `${periodName(report.data.period.kind)} ${reportPeriodText(report.data.period)} · 학습자 ${num(report.data.totals.learners)}명 · 학습 로그 ${num(report.data.totals.logs)}건`
    : report.data.narrative;

/**
 * 문서를 만든 뒤 띄우는 안내. 학부모용인데 동의가 없으면 전송이 막혔다고 덧붙인다.
 * 동의는 문서에 저장하지 않으므로(서버와 같음) 만들 때 화면이 아는 값을 받는다.
 */
export const documentCreatedMessage = (
  report: LearningReportData,
  consent: boolean | null,
) =>
  `${learningDocumentTitle(report)}을(를) 만들었어요. 칸반 확정 열에 들어갔어요.` +
  (report.kind === 'lms_parent' && consent === false
    ? ' 보호자 동의가 없어 학부모 전송은 막혀 있어요.'
    : '');

/** 서비스팀 직원·팀장만 만든다. 대표는 만들지 않는다(기획서 v8, 서버도 STAFF/LEAD만 허용). */
export function learningReportDocument(
  identity: PreviewIdentity,
  report: LearningReportData,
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
    updatedAt: report.data.generated_at,
    reason: '',
  };
}
