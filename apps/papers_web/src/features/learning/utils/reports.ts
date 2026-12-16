// 학습 로그 정형 문서(통합본 `lms_summary`·학부모용 `lms_parent`)의 스냅샷.
// 기획서 v8: Document가 학습 로그 사본으로 만들고, 문서는 생성 즉시 확정·수정 불가다.
// 프리뷰에서는 CSV 저장과 같은 범위의 가짜 원본 로그로 계산한다. 문서에는 이 스냅샷만 저장해 다시 그린다.
import { z } from 'zod';

const n = z.number();
const day = z.string(); // 'YYYY-MM-DD'
const range = z.object({ from: day, to: day });

export const summaryReportSchema = z.object({
  kind: z.literal('lms_summary'),
  generatedAt: z.string(),
  range,
  /** 화면 필터를 글로 쓴 범위(학습자 · 강의 · 난이도 · 기기) */
  scope: z.string(),
  totals: z.object({
    learners: n,
    events: n,
    videos: n,
    quizzes: n,
    avgScore: n.nullable(),
  }),
  /** 학습자별 표. 이름 대신 익명 ID만 쓴다 */
  learners: z.array(
    z.object({
      id: z.string(),
      events: n,
      videos: n,
      quizzes: n,
      avgScore: n.nullable(),
    }),
  ),
  /** 강의별 진도 요약. 시작·완료는 학습자·콘텐츠 쌍 수 */
  tracks: z.array(
    z.object({
      track: z.string(),
      learners: n,
      started: n,
      completed: n,
      avgProgress: n,
    }),
  ),
});

export const parentReportSchema = z.object({
  kind: z.literal('lms_parent'),
  generatedAt: z.string(),
  learnerId: z.string(),
  /** 보호자 전달 동의(생성 시점). 전송 직전에 LMS에서 다시 확인한다 */
  consent: z.boolean(),
  range,
  /** 수강 강의·진도. 시작·완료는 콘텐츠 수 */
  courses: z.array(
    z.object({
      track: z.string(),
      started: n,
      completed: n,
      avgProgress: n,
    }),
  ),
  /** 퀴즈 점수 목록(제출 순). 원본 로그 필드(log_id·content_id·기기)는 넣지 않는다 */
  scores: z.array(z.object({ date: day, track: z.string(), score: n })),
  avgScore: n.nullable(),
  summary: z.string(),
});

export const learningReportSchema = z.discriminatedUnion('kind', [
  summaryReportSchema,
  parentReportSchema,
]);
export type SummaryReport = z.infer<typeof summaryReportSchema>;
export type ParentReport = z.infer<typeof parentReportSchema>;
export type LearningReport = z.infer<typeof learningReportSchema>;

/** 계산에 쓰는 로그 항목(가짜 원본 로그의 일부 열) */
type LogRow = {
  event_time: string;
  user_id: string;
  content_id: string;
  event_name: string;
  progress_status: number;
  score: number | null;
};
type ContentRow = { content_id: string; track_name: string };

const round1 = (v: number) => Math.round(v * 10) / 10;
const average = (values: number[]) =>
  values.length
    ? round1(values.reduce((a, b) => a + b, 0) / values.length)
    : null;
const scoresOf = (rows: LogRow[]) =>
  rows.flatMap((r) =>
    r.event_name === 'quiz_submit' && r.score != null ? [r.score] : [],
  );

/** 강의(트랙) 순서는 콘텐츠 목록에 처음 나온 순서 */
function trackOrder(contents: readonly ContentRow[]) {
  const order = [...new Set(contents.map((c) => c.track_name))];
  return {
    order,
    of: new Map(contents.map((c) => [c.content_id, c.track_name])),
  };
}

/** 쌍(학습자·콘텐츠 또는 콘텐츠)마다 최고 진도와 완료 여부 */
function pairs(rows: LogRow[], key: (r: LogRow) => string) {
  const map = new Map<string, { progress: number; done: boolean }>();
  for (const r of rows) {
    const p = map.get(key(r)) ?? { progress: 0, done: false };
    p.progress = Math.max(p.progress, r.progress_status);
    if (r.event_name === 'course_complete') p.done = true;
    map.set(key(r), p);
  }
  return [...map.values()];
}

function trackRows(rows: LogRow[], contents: readonly ContentRow[]) {
  const { order, of } = trackOrder(contents);
  return order.flatMap((track) => {
    const mine = rows.filter((r) => of.get(r.content_id) === track);
    if (!mine.length) return [];
    return [{ track, rows: mine }];
  });
}

// DEFAULT: 기획서 v8 통합본 기본 구성(기간 · 학습자별 표 · 강의별 진도 요약). 학습자는 ID 순.
export function buildSummaryReport({
  logs,
  contents,
  range,
  scope,
  now = new Date(),
}: {
  logs: readonly LogRow[];
  contents: readonly ContentRow[];
  range: { from: string; to: string };
  scope: string;
  now?: Date;
}): SummaryReport {
  const rows = [...logs];
  const byLearner = new Map<string, LogRow[]>();
  for (const r of rows)
    byLearner.set(r.user_id, [...(byLearner.get(r.user_id) ?? []), r]);
  const learners = [...byLearner.keys()].sort().map((id) => {
    const mine = byLearner.get(id)!;
    return {
      id,
      events: mine.length,
      videos: mine.filter((r) => r.event_name === 'video_start').length,
      quizzes: mine.filter((r) => r.event_name === 'quiz_submit').length,
      avgScore: average(scoresOf(mine)),
    };
  });
  const tracks = trackRows(rows, contents).map(({ track, rows: mine }) => {
    const ps = pairs(mine, (r) => r.user_id + '|' + r.content_id);
    return {
      track,
      learners: new Set(mine.map((r) => r.user_id)).size,
      started: ps.length,
      completed: ps.filter((p) => p.done).length,
      avgProgress: Math.round(average(ps.map((p) => p.progress)) ?? 0),
    };
  });
  return {
    kind: 'lms_summary',
    generatedAt: now.toISOString(),
    range,
    scope,
    totals: {
      learners: learners.length,
      events: rows.length,
      videos: rows.filter((r) => r.event_name === 'video_start').length,
      quizzes: rows.filter((r) => r.event_name === 'quiz_submit').length,
      avgScore: average(scoresOf(rows)),
    },
    learners,
    tracks,
  };
}

// DEFAULT: 기획서 v8 학부모용 기본 구성. 기간은 그 학습자의 첫 기록일 ~ 마지막 기록일(지금 미리보기와 같음).
export function buildParentReport({
  logs,
  contents,
  learnerId,
  consent,
  now = new Date(),
}: {
  logs: readonly LogRow[];
  contents: readonly ContentRow[];
  learnerId: string;
  consent: boolean;
  now?: Date;
}): ParentReport {
  const rows = logs
    .filter((r) => r.user_id === learnerId)
    .sort((a, b) => a.event_time.localeCompare(b.event_time));
  const { of } = trackOrder(contents);
  const courses = trackRows(rows, contents)
    .map(({ track, rows: mine }) => {
      const ps = pairs(mine, (r) => r.content_id);
      return {
        track,
        started: ps.length,
        completed: ps.filter((p) => p.done).length,
        avgProgress: Math.round(average(ps.map((p) => p.progress)) ?? 0),
      };
    })
    .sort((a, b) => b.started - a.started || a.track.localeCompare(b.track));
  const scores = rows.flatMap((r) =>
    r.event_name === 'quiz_submit' && r.score != null
      ? [
          {
            date: r.event_time.slice(0, 10),
            track: of.get(r.content_id) ?? '',
            score: r.score,
          },
        ]
      : [],
  );
  const avgScore = average(scores.map((s) => s.score));
  const from = rows[0]?.event_time.slice(0, 10) ?? '';
  const to = rows.at(-1)?.event_time.slice(0, 10) ?? '';
  const started = courses.reduce((s, c) => s + c.started, 0);
  const completed = courses.reduce((s, c) => s + c.completed, 0);
  const dot = (iso: string) => iso.replaceAll('-', '.');
  // DEFAULT: 한 줄 요약 문장 틀
  const summary =
    `${learnerId} 학습자는 ${dot(from)}부터 ${dot(to)}까지 콘텐츠 ${started}개를 학습했고 ${completed}개를 완료했어요.` +
    (courses[0] ? ` 가장 많이 학습한 강의는 ${courses[0].track}예요.` : '') +
    (avgScore != null
      ? ` 퀴즈 평균은 ${avgScore.toFixed(1)}점이에요.`
      : ' 아직 제출한 퀴즈는 없어요.');
  return {
    kind: 'lms_parent',
    generatedAt: now.toISOString(),
    learnerId,
    consent,
    range: { from, to },
    courses,
    scores,
    avgScore,
    summary,
  };
}

/** 문서 뷰어용: 저장된 스냅샷이 깨졌으면 null */
export function readLearningSnapshot(doc: {
  learningReport?: unknown;
}): LearningReport | null {
  const parsed = learningReportSchema.safeParse(doc.learningReport);
  return parsed.success ? parsed.data : null;
}
