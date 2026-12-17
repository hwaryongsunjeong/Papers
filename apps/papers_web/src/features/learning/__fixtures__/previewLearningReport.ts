// 프리뷰 모드의 학습 정형 보고서 데이터. Document 서버가 `POST /v2/reports/learning`으로 문서에 저장하는
// report_data(공유 스키마 learningReportDataSchema)와 같은 모양이다. 실제 학습자 데이터는 없다.
// 가짜 원본 로그(fakeLearningLogs)를 서버 집계 규칙(ADR-20261216-learning-dashboard)대로 묶는다.
// 서버 모드에서는 쓰지 않는다. 숫자와 문장은 서버가 만든다(ADR-20261216-learning-report-generation).
import {
  learningDashboardResponseSchema,
  learningReportDataSchema,
  type GenerateLearningReportRequest,
  type LearningDashboardResponse,
} from '@papers/schemas';
import { FAKE_START, FAKE_TRACKS, type RawContent } from './fakeLearningLogs';
import { previewLearning } from './previewLearning';

type Period = GenerateLearningReportRequest['period'];

const DAY = 86_400_000;
const KST = 9 * 3_600_000;
// DEFAULT: 프리뷰의 "오늘"은 2025-03-02 00:00 KST다. 가짜 로그(2025-01-01부터 59일, UTC)의 마지막 기록이
// KST로 3월 1일 오전이라, 서버처럼 "오늘 0시 제외 상한"으로 잘라도 모든 가짜 로그가 학기 기간에 들어간다.
export const PREVIEW_TODAY = FAKE_START + 60 * DAY - KST;
// DEFAULT: 프리뷰에는 학기 설정이 없어 학기(term)를 가짜 로그 전체 기간(2025-01-01 KST부터)으로 둔다.
const PERIOD_DAYS: Record<Period, number> = { d7: 7, d30: 30, term: 60 };

/** 서버와 같은 KST 자정 기준 반개구간 [from, to) */
export const previewPeriod = (kind: Period) => ({
  kind,
  from: new Date(PREVIEW_TODAY - PERIOD_DAYS[kind] * DAY).toISOString(),
  to: new Date(PREVIEW_TODAY).toISOString(),
});

const msOf = (eventTime: string) =>
  Date.parse(eventTime.replace(' ', 'T') + 'Z');
const iso = (ms: number) => new Date(ms).toISOString();
const round2 = (v: number) => Math.round(v * 100) / 100;
// 가짜 강좌 ID(LMS ID 형식). 가짜 데이터에는 강좌 이름만 있다
const TRACKS = FAKE_TRACKS.map((title, i) => ({
  id: 'TRACK_' + String(i + 1).padStart(2, '0'),
  title,
}));
const trackIdOf = (title: string) => TRACKS.find((t) => t.title === title)!.id;
const trackTitleOf = (id: string) => TRACKS.find((t) => t.id === id)!.title;
// 서버 진도 분모는 영상·퀴즈 콘텐츠다. 가짜 데이터의 읽기·실습 콘텐츠는 LMS 계약에 없어 진도에서 뺀다.
const counted = (c: RawContent) =>
  c.content_type === 'video' || c.content_type === 'quiz';

type Content = RawContent & { n: number };
function contentIndex() {
  const { raw } = previewLearning();
  const byId = new Map<string, Content>();
  const totals = new Map<string, number>();
  raw.contents.forEach((c, i) => {
    byId.set(c.content_id, { ...c, n: (i % 10) + 1 });
    const id = trackIdOf(c.track_name);
    if (counted(c)) totals.set(id, (totals.get(id) ?? 0) + 1);
  });
  return { byId, totals };
}

/** 기간 끝 전의 가짜 로그(학습자를 주면 그 학습자만)와 콘텐츠 정보 */
function logsBefore(to: number, userId?: string) {
  const { raw } = previewLearning();
  const { byId } = contentIndex();
  return raw.logs.flatMap((l) => {
    const content = byId.get(l.content_id);
    const at = msOf(l.event_time);
    return content && at < to && (!userId || l.user_id === userId)
      ? [{ ...l, at, content, track: trackIdOf(content.track_name) }]
      : [];
  });
}

type UserTotals = {
  events: number;
  videos: Set<string>;
  quizzes: number;
  scores: number[];
  last: number;
};
type TrackTotals = {
  track_id: string;
  title: string;
  learners: number;
  completed: number;
  sum: number;
};

const cache = new Map<string, LearningDashboardResponse>();

/** 서버 대시보드 응답과 같은 모양의 가짜 집계(학습자를 주면 그 학습자만) */
export function previewLearningDashboard(
  kind: Period,
  userId?: string,
): LearningDashboardResponse {
  const key = `${kind}:${userId ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const { raw } = previewLearning();
  const { totals } = contentIndex();
  const period = previewPeriod(kind);
  const from = Date.parse(period.from),
    to = Date.parse(period.to);
  const logs = logsBefore(to, userId);

  // 학습자 요약: 기간 안 로그 수, 영상 시청(학습자·콘텐츠 쌍), 퀴즈 응시(재응시 포함)와 점수 평균
  const users = new Map<string, UserTotals>();
  for (const l of logs) {
    if (l.at < from) continue;
    const u = users.get(l.user_id) ?? {
      events: 0,
      videos: new Set<string>(),
      quizzes: 0,
      scores: [],
      last: 0,
    };
    u.events += 1;
    if (l.event_name === 'video_start') u.videos.add(l.content_id);
    if (l.event_name === 'quiz_submit') {
      u.quizzes += 1;
      if (l.score != null) u.scores.push(l.score);
    }
    u.last = Math.max(u.last, l.at);
    users.set(l.user_id, u);
  }

  // 강좌 시작(학습자·강좌별 첫 course_start)과 콘텐츠 완료(기간 끝 전 첫 완료)
  // DEFAULT: 가짜 로그에는 video_complete가 없어 course_complete(진도 100)를 영상 완료로 본다.
  // 서버처럼 quiz_submit도 그 콘텐츠의 완료다.
  const starts = new Map<string, number>();
  const done = new Map<string, Set<string>>();
  for (const l of logs) {
    const k = `${l.user_id}:${l.track}`;
    if (l.event_name === 'course_start')
      starts.set(k, Math.min(starts.get(k) ?? Infinity, l.at));
    if (
      counted(l.content) &&
      (l.event_name === 'course_complete' || l.event_name === 'quiz_submit')
    )
      done.set(k, (done.get(k) ?? new Set<string>()).add(l.content_id));
  }
  const progress = [...starts.entries()]
    .map(([k, started]) => {
      const [user_id, track_id] = k.split(':');
      const total = totals.get(track_id) ?? 0;
      const n = done.get(k)?.size ?? 0;
      return {
        user_id,
        track_id,
        title: trackTitleOf(track_id),
        progress: total ? Math.min(100, Math.floor((n * 100) / total)) : 0,
        completed: total > 0 && n >= Math.ceil(total * 0.9),
        inCohort: started >= from,
      };
    })
    .filter((p) => users.has(p.user_id))
    .sort((a, b) => a.track_id.localeCompare(b.track_id));

  const consent = new Map(raw.users.map((u) => [u.user_id, u.consent]));
  const learners = [...users.keys()].sort().map((id) => {
    const u = users.get(id)!;
    return {
      user_id: id,
      // DEFAULT: 가짜 학습자에는 이름이 없어 ID를 이름으로 쓴다.
      name: id,
      consent_granted: consent.get(id) ?? false,
      events: u.events,
      video_views: u.videos.size,
      quiz_attempts: u.quizzes,
      average_score: u.scores.length
        ? round2(u.scores.reduce((s, v) => s + v, 0) / u.scores.length)
        : null,
      progress: progress
        .filter((p) => p.user_id === id)
        .map((p) => ({
          track_id: p.track_id,
          title: p.title,
          progress: p.progress,
          completed: p.completed,
        })),
    };
  });
  // 강좌 집계 집단: 기간 안에 그 강좌를 처음 시작한 학습자
  const tracks = new Map<string, TrackTotals>();
  for (const p of progress) {
    if (!p.inCohort) continue;
    const t = tracks.get(p.track_id) ?? {
      track_id: p.track_id,
      title: p.title,
      learners: 0,
      completed: 0,
      sum: 0,
    };
    t.learners += 1;
    t.completed += Number(p.completed);
    t.sum += p.progress;
    tracks.set(p.track_id, t);
  }
  const last = Math.max(0, ...[...users.values()].map((u) => u.last));
  const sumOf = (field: 'events' | 'video_views' | 'quiz_attempts') =>
    learners.reduce((s, l) => s + l[field], 0);
  const result = learningDashboardResponseSchema.parse({
    period,
    // DEFAULT: 서버 집계 워커처럼 "오늘" 09:00 KST에 갱신했다고 둔다.
    refreshed_at: iso(PREVIEW_TODAY + KST),
    totals: {
      logs: sumOf('events'),
      learners: learners.length,
      video_views: sumOf('video_views'),
      quiz_attempts: sumOf('quiz_attempts'),
    },
    learners,
    tracks: [...tracks.values()].map((t) => ({
      track_id: t.track_id,
      title: t.title,
      learners: t.learners,
      completed: t.completed,
      average_progress: round2(t.sum / t.learners),
    })),
    last_event_at: last ? iso(last) : null,
  });
  cache.set(key, result);
  return result;
}

/** 학습자 한 명의 기간 안 퀴즈 제출(재응시 포함, 제출 순). 원본 로그 ID·기기는 넣지 않는다 */
function previewQuizzes(kind: Period, userId: string) {
  const period = previewPeriod(kind);
  const from = Date.parse(period.from);
  return logsBefore(Date.parse(period.to), userId)
    .filter((l) => l.event_name === 'quiz_submit' && l.at >= from)
    .sort((a, b) => a.at - b.at || a.log_id.localeCompare(b.log_id))
    .map((l) => ({
      // DEFAULT: 가짜 콘텐츠에는 제목이 없어 "강좌 n번 퀴즈"로 쓴다.
      title: `${l.content.track_name} ${l.content.n}번 퀴즈`,
      track_title: l.content.track_name,
      submitted_at: iso(l.at),
      score: l.score,
    }));
}

// 서버 보고서 생성(apps/document reports/render.ts의 reportData)과 같은 규칙으로 report_data를 만든다.
// 범위에 로그가 없으면 null이다(서버의 409 NO_LEARNING_DATA, 없는 학습자도 같다).
const [summarySchema, parentSchema] = learningReportDataSchema.options;

/** 집계 스냅샷에서 보고서 공통 값. 보고서에는 동의 여부를 저장하지 않는다(발송 직전에 LMS에서 다시 확인) */
function reportBase(period: Period, userId: string | undefined, now: Date) {
  const snapshot = previewLearningDashboard(period, userId);
  if (!snapshot.totals.logs) return null;
  const learners = snapshot.learners.map((learner) => {
    const { consent_granted: consent, ...rest } = learner;
    void consent;
    return rest;
  });
  const common = {
    period: snapshot.period,
    refreshed_at: snapshot.refreshed_at,
    generated_at: now.toISOString(),
  };
  return { snapshot, learners, common };
}

/** 통합본(lms_summary). 학습자를 주면 그 학습자만 담는다(서버 요청의 선택 user_id) */
export function previewSummaryReport(
  period: Period,
  userId?: string,
  now = new Date(),
) {
  const base = reportBase(period, userId, now);
  if (!base) return null;
  return summarySchema.parse({
    kind: 'lms_summary',
    version: 1,
    data: {
      ...base.common,
      totals: base.snapshot.totals,
      learners: base.learners,
      tracks: base.snapshot.tracks,
    },
  });
}

/** 학부모용(lms_parent). 학습자 한 명이 필요하다 */
export function previewParentReport(
  period: Period,
  userId: string,
  now = new Date(),
) {
  const base = reportBase(period, userId, now);
  if (!base) return null;
  const learner = base.learners[0];
  const score =
    learner.average_score === null
      ? '기록된 퀴즈 점수가 없습니다.'
      : `평균 점수는 ${learner.average_score}점입니다.`;
  // 서버 render.ts와 같은 문장(사실만, AI 평가 없음)
  const narrative = `${learner.name} 학습자는 기간 내 영상 ${learner.video_views}개를 시청하고 퀴즈에 ${learner.quiz_attempts}회 응시했습니다. ${score}`;
  return parentSchema.parse({
    kind: 'lms_parent',
    version: 1,
    data: {
      ...base.common,
      learner,
      quizzes: previewQuizzes(period, learner.user_id),
      narrative,
    },
  });
}
