// 학습 로그 정형 문서(통합본 `lms_summary`·학부모용 `lms_parent`)의 저장 데이터와 표기.
// ADR-20261216-learning-report-generation: 숫자·문장은 Document 서버가 집계 스냅샷으로 만들고
// (`POST /v2/reports/learning`), 웹은 종류·기간·학습자만 고른다. 웹에서 수치를 계산해 문서로 만들지 않는다.
// 저장 모양은 문서 report_data와 같은 공유 스키마(learningReportDataSchema)를 그대로 쓴다.
import {
  learningReportDataSchema,
  type GenerateLearningReportRequest,
  type LearningReportData,
} from '@papers/schemas';

export type LearningReportPeriod = GenerateLearningReportRequest['period'];
export type SummaryReportData = Extract<
  LearningReportData,
  { kind: 'lms_summary' }
>;
export type ParentReportData = Extract<
  LearningReportData,
  { kind: 'lms_parent' }
>;

/** 서버 집계 기간(기본 30일). 학기는 서버에 학기 설정이 있어야 만들 수 있다 */
export const PERIOD_OPTIONS: readonly [LearningReportPeriod, string][] = [
  ['d7', '최근 7일'],
  ['d30', '최근 30일'],
  ['term', '학기'],
];
export const periodName = (kind: LearningReportPeriod) =>
  PERIOD_OPTIONS.find(([key]) => key === kind)?.[1] ?? kind;

const KST = 9 * 3_600_000;
const kst = (ms: number) => new Date(ms + KST).toISOString();
/** 한국 시간 날짜(YYYY.MM.DD). 서버 문서 본문과 같은 표기 */
export const reportDate = (iso: string) =>
  kst(Date.parse(iso)).slice(0, 10).replaceAll('-', '.');
/** 한국 시간 날짜·시각(YYYY.MM.DD HH:MM) */
export const reportDateTime = (iso: string) =>
  `${reportDate(iso)} ${kst(Date.parse(iso)).slice(11, 16)}`;
/** 기간 [from, to)의 한국 시간 날짜. to는 제외 상한이라 그 전날까지 */
export const reportPeriodText = (period: { from: string; to: string }) =>
  `${reportDate(period.from)} ~ ${reportDate(new Date(Date.parse(period.to) - 1).toISOString())}`;
/** 점수 표기. 점수 없음(null)과 0점을 구분한다 */
export const scoreText = (value: number | null) =>
  value === null ? '점수 없음' : `${value}점`;

/** 문서 뷰어용: 저장된 데이터가 없거나 예전 모양이면 null(제목·본문만 보여 준다) */
export function readLearningSnapshot(doc: {
  learningReport?: unknown;
}): LearningReportData | null {
  const parsed = learningReportDataSchema.safeParse(doc.learningReport);
  return parsed.success ? parsed.data : null;
}
