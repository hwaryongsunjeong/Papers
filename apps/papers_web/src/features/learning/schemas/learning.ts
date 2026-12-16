import { z } from 'zod';

// 학습 로그 대시보드 응답 스키마.
// 서버 API는 아직 없다(contracts에 없음). 프리뷰 데이터도 같은 스키마를 통과시켜 모양을 맞춘다.
// 필요한 계약은 tracks/fullstack/docs/design/2026-12-10-learning-dashboard-contract-needs.md 참고.

const n = z.number();
const nums = z.array(n);
const pair = z.tuple([n, n]);

/** 주차 × 트랙 × 난이도 × 기기 집계 칸의 값 이름(순서가 cells 값 순서). */
export const learningMetrics = [
  'events',
  'evStart',
  'evVideo',
  'evProgress',
  'evQuiz',
  'evComplete',
  'pairs',
  'reachVideo',
  'reachQuiz',
  'reachComplete',
  'scoreSum',
  'scoreCount',
] as const;
export type LearningMetric = (typeof learningMetrics)[number];

export const learningOverviewSchema = z.object({
  meta: z.object({
    totalLogs: n,
    learners: n,
    contents: n,
    registeredLearners: n,
  }),
  /** 첫 로그 날짜부터 7일씩. 마지막 주는 7일보다 짧을 수 있다. 날짜는 YYYY-MM-DD(UTC). */
  weeks: z.array(z.object({ start: z.string(), end: z.string() })).min(1),
  weeklyLearners: nums,
  tracks: z.array(z.string()),
  /** [주차, 트랙, 난이도, 기기, ...learningMetrics 순서의 값] */
  cells: z.array(nums),
  quality: z.object({
    unknownLearner: nums,
    unknownContent: nums,
    scoreOutOfRange: nums,
    progressOutOfRange: nums,
  }),
  insights: z.object({
    /** 활동 등급(낮음·보통·높음)별 [시작 조합, 완료 조합] */
    activityFactor: z.array(pair),
    /** 트랙별 [시작 조합, 완료 조합] */
    trackFactor: z.array(pair),
    /** 미완료 조합의 최고 진도 10% 구간별 수 */
    stalled: nums,
    nearComplete: z.array(
      z.object({
        learner: z.string(),
        content: z.string(),
        track: n,
        level: n,
        progress: n,
        lastDay: n,
      }),
    ),
    beforeJoin: nums,
    beforeJoinLearners: n,
    inactiveRegistered: n,
  }),
  daily: z.object({
    /** [날짜 오프셋, 트랙, 난이도, 기기, 이벤트 수, 완료 콘텐츠 수] */
    cells: z.array(nums),
    /** 날짜 오프셋별 활동 학습자 수. 0이면 수집된 로그가 없는 날 */
    learners: nums,
  }),
});

export const learnerSummarySchema = z.object({
  id: z.string(),
  /** 0 낮음 · 1 보통 · 2 높음 · -1 알 수 없음 */
  activity: n,
  /** 0 Web · 1 Android · 2 iOS · -1 알 수 없음 */
  device: n,
  events: n,
  firstDay: n,
  lastDay: n,
  started: n,
  completed: n,
  quizzes: n,
  scoreSum: n,
  /** 활동한 주차 비트(1 << 주차) */
  weeks: n,
  /** 로그가 있는 [주차, 트랙, 난이도, 실제 기기] 조합(중복 없음). 필터별 활동 학습자를 센다 */
  cells: z.array(z.tuple([n, n, n, n])),
  tracks: z.array(
    z.object({ track: n, started: n, completed: n, progress: n }),
  ),
  recentScores: nums,
  /** 보호자 전달 동의. LMS가 소유하며 발송 직전에 다시 확인한다 */
  consent: z.boolean(),
});

export const learningDashboardSchema = z.object({
  overview: learningOverviewSchema,
  learners: z.array(learnerSummarySchema),
});

export const learnerDetailSchema = z.object({
  weekEvents: nums,
  weekDone: nums,
  /** [날짜 오프셋, 점수, 콘텐츠 번호] 제출 순 */
  scores: z.array(z.tuple([n, n, n])),
  /** [콘텐츠 번호, 최고 단계(0 시작·1 학습·2 퀴즈·3 완료), 최고 진도, 첫 학습일, 마지막 학습일, 이벤트 수, 첫 완료일(-1 없음), 첫 완료 기기(-1 없음)] */
  contents: z.array(z.tuple([n, n, n, n, n, n, n, n])),
  /** [날짜 오프셋, 콘텐츠 번호, 이벤트 수, 그날 최고 진도, 기기, 그날 최고 단계] 그날 그 콘텐츠·기기에 로그가 있을 때만 */
  contentDaily: z.array(z.tuple([n, n, n, n, n, n])),
  /** [날짜 오프셋, 이벤트 수, 완료 콘텐츠 수, 퀴즈 제출 수] 활동한 날만 */
  daily: z.array(z.tuple([n, n, n, n])),
  /** 이벤트 종류(시작·영상·진도·퀴즈·완료)별 주차 건수 */
  eventTypes: z.array(nums),
  /** 강의 시작·영상 시작·퀴즈 제출·강의 완료가 한 번이라도 있는 콘텐츠 수 */
  funnel: z.tuple([n, n, n, n]),
});

export const learnerDetailsSchema = z.object({
  /** 콘텐츠 번호 → [종류, 난이도, 트랙] */
  contents: z.record(z.string(), z.tuple([n, n, n])),
  learners: z.record(z.string(), learnerDetailSchema),
});

export type LearningOverview = z.infer<typeof learningOverviewSchema>;
export type LearnerSummary = z.infer<typeof learnerSummarySchema>;
export type LearningDashboardData = z.infer<typeof learningDashboardSchema>;
export type LearnerDetail = z.infer<typeof learnerDetailSchema>;
export type LearnerDetails = z.infer<typeof learnerDetailsSchema>;
