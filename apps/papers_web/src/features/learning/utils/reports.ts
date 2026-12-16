// 학습 로그 정형 문서(통합본 `lms_summary`·학부모용 `lms_parent`)의 스냅샷.
// 기획서 v8: Document가 학습 로그 사본으로 만들고, 문서는 생성 즉시 확정·수정 불가다.
// 대시보드가 받은 데이터(집계·학습자 요약·학습자 상세)와 화면 계산(overviewModel·learnerModel)으로 만든다.
// 그래서 문서 숫자는 만든 시점의 대시보드 화면 숫자와 같고, 서버 API가 연결돼도 그대로 동작한다.
import { z } from 'zod';
import type {
  LearnerDetails,
  LearnerSummary,
  LearningOverview,
} from '../schemas/learning';
import { contentMeta, doneIn, type Dims } from './details';
import {
  effectiveFilter,
  learnersInFilter,
  type LearningFilter,
} from './filters';
import {
  LEVEL_KEYS,
  LEVEL_NAMES,
  mean,
  sum,
  type LearningCalendar,
} from './format';
import { learnerModel } from './learner';
import {
  dimensionOf,
  metricIndex,
  overviewModel,
  type Insight,
  type Kpi,
} from './overview';

const n = z.number();
const day = z.string(); // 'YYYY-MM-DD'
const range = z.object({ from: day, to: day });

export const summaryReportSchema = z.object({
  kind: z.literal('lms_summary'),
  generatedAt: z.string(),
  range,
  /** 화면 필터를 글로 쓴 범위(학습자 · 강의 · 난이도 · 기기) */
  scope: z.string(),
  /** 만든 대시보드 보기: 전체 학습자 또는 학습자 한 명 */
  view: z.enum(['overview', 'learner']),
  /** 대시보드 핵심 지표 카드(화면 문구 그대로) */
  kpis: z.array(
    z.object({
      label: z.string(),
      value: z.string(),
      unit: z.string(),
      foot: z.string(),
      delta: z.string().nullable(),
    }),
  ),
  /** 대시보드 핵심 발견 문장과 그 제목(기준 기간 포함) */
  insightsTitle: z.string(),
  insights: z.array(
    z.object({ label: z.string(), text: z.string(), detail: z.string() }),
  ),
  /** 강의별 완료. 시작·완료는 학습자·콘텐츠 쌍 수(대시보드 완료율과 같은 기준) */
  tracks: z.array(
    z.object({ track: z.string(), learners: n, started: n, completed: n }),
  ),
  /** 학습자별 표. 이름 대신 익명 ID만 쓴다 */
  learners: z.array(
    z.object({
      id: z.string(),
      events: n,
      started: n,
      completed: n,
      quizzes: n,
      avgScore: n.nullable(),
    }),
  ),
  /** 표를 읽을 때 알아야 할 계산 한계 */
  notes: z.array(z.string()),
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

const round1 = (v: number | null) =>
  v == null ? null : Math.round(v * 10) / 10;
const isoDay = (cal: LearningCalendar, off: number) =>
  cal.dateOf(off).toISOString().slice(0, 10);

/** 화면 필터를 글로 쓴 범위 */
export function scopeText(filter: LearningFilter) {
  const f = effectiveFilter(filter);
  return [
    f.learner ?? '전체 학습자',
    f.track ?? '전체 강의명',
    f.level ? LEVEL_NAMES[LEVEL_KEYS.indexOf(f.level)] : '전체 난이도',
    f.device ?? '전체 기기',
  ].join(' · ');
}

/**
 * 학습자 한 명의 선택 범위 기록. 시작·완료는 완료 목록(completedLearners)과 같은 기준이다.
 * 퀴즈는 학습자 상세에 기기가 없어 기기 필터를 적용하지 않는다(notes에 밝힌다).
 */
function learnerRow(
  details: LearnerDetails,
  id: string,
  f: LearningFilter,
  dm: Dims,
  cal: LearningCalendar,
) {
  const rec = details.learners[id];
  const row = { id, events: 0, started: 0, completed: 0, quizzes: 0 };
  if (!rec) return { ...row, avgScore: null };
  const inRange = (d: number) =>
    cal.weekOfDay(d) >= f.from && cal.weekOfDay(d) <= f.to;
  const fits = (content: number) => {
    const m = contentMeta(details, content);
    return (
      (dm.track < 0 || m[2] === dm.track) && (dm.level < 0 || m[1] === dm.level)
    );
  };
  row.events = sum(
    rec.contentDaily
      .filter(
        (e) =>
          inRange(e[0]) && fits(e[1]) && (dm.device < 0 || e[4] === dm.device),
      )
      .map((e) => e[2]),
  );
  const onDevice =
    dm.device < 0
      ? null
      : new Set(
          rec.contentDaily
            .filter((e) => e[4] === dm.device && inRange(e[0]))
            .map((e) => e[1]),
        );
  for (const c of rec.contents) {
    if (cal.weekOfDay(c[4]) < f.from || cal.weekOfDay(c[3]) > f.to) continue;
    if (!fits(c[0]) || (onDevice && !onDevice.has(c[0]))) continue;
    row.started += 1;
    if (doneIn(c, f, cal) && (!onDevice || c[7] === dm.device))
      row.completed += 1;
  }
  const scores = rec.scores
    .filter((s) => inRange(s[0]) && fits(s[2]))
    .map((s) => s[1]);
  row.quizzes = scores.length;
  return { ...row, avgScore: round1(mean(scores)) };
}

/** 전체 보기의 강의별 완료: 집계 칸의 시작 쌍·완료 쌍(대시보드 완료율·도넛과 같은 값) */
function overviewTracks(
  ov: LearningOverview,
  learners: readonly LearnerSummary[],
  f: LearningFilter,
  dm: Dims,
) {
  const pairs = metricIndex('pairs'),
    done = metricIndex('reachComplete');
  return ov.tracks.flatMap((track, t) => {
    if (dm.track >= 0 && dm.track !== t) return [];
    const cells = ov.cells.filter(
      (c) =>
        c[0] >= f.from &&
        c[0] <= f.to &&
        c[1] === t &&
        (dm.level < 0 || c[2] === dm.level) &&
        (dm.device < 0 || c[3] === dm.device),
    );
    const started = sum(cells.map((c) => c[pairs]));
    if (!started) return [];
    return [
      {
        track,
        learners: learnersInFilter(learners, ov, { ...f, track }).length,
        started,
        completed: sum(cells.map((c) => c[done])),
      },
    ];
  });
}

const kpisOf = (kpis: readonly Kpi[]) =>
  kpis.map((k) => ({
    label: k.label,
    value: k.value,
    unit: k.unit,
    foot: k.foot,
    delta: k.delta?.text ?? null,
  }));
const insightsOf = (insights: readonly Insight[]) =>
  insights.map((i) => ({
    label: i.label,
    text: i.lead + i.em + i.tail,
    detail: i.detail,
  }));

// DEFAULT: 기획서 v8 통합본 기본 구성(표지 · 기간 · 학습자별 표 · 강좌별 진도 요약)에
// 대시보드 핵심 지표·핵심 발견을 더한다(사용자 결정 12/16). 학습자는 ID 순.
export function buildSummaryReport({
  overview: ov,
  learners,
  details,
  filter,
  cal,
  now = new Date(),
}: {
  overview: LearningOverview;
  learners: readonly LearnerSummary[];
  details: LearnerDetails;
  filter: LearningFilter;
  cal: LearningCalendar;
  now?: Date;
}): SummaryReport {
  const f = effectiveFilter(filter);
  const dm = dimensionOf(ov, f);
  const one = f.learner ? learners.find((a) => a.id === f.learner) : undefined;
  const base = {
    kind: 'lms_summary' as const,
    generatedAt: now.toISOString(),
    range: { from: cal.weeks[f.from].start, to: cal.weeks[f.to].end },
    scope: scopeText(f),
    notes:
      dm.device >= 0
        ? [
            '학습자별 퀴즈 제출·평균에는 기기 필터를 적용하지 않았어요(학습자 기록에 퀴즈를 낸 기기가 없어요).',
          ]
        : [],
  };
  if (one) {
    const m = learnerModel(ov, details, one, f, dm, cal);
    return {
      ...base,
      view: 'learner',
      kpis: kpisOf(m.kpis),
      insightsTitle: '이 학습자의 발견 (전체 기간)',
      insights: insightsOf(m.insights),
      tracks: m.progress.map((p) => ({
        track: p.label,
        learners: 1,
        started: p.started,
        completed: p.done,
      })),
      learners: [learnerRow(details, one.id, f, dm, cal)],
    };
  }
  const m = overviewModel(ov, learners, f, cal);
  return {
    ...base,
    view: 'overview',
    kpis: kpisOf(m.kpis),
    insightsTitle: '핵심 발견 (전체 기간)',
    insights: insightsOf(m.insights),
    tracks: overviewTracks(ov, learners, f, dm),
    learners: learnersInFilter(learners, ov, f)
      .map((a) => a.id)
      .sort()
      .map((id) => learnerRow(details, id, f, dm, cal)),
  };
}

// DEFAULT: 기획서 v8 학부모용 기본 구성. 기간은 그 학습자의 첫 기록일 ~ 마지막 기록일(전체 기간).
export function buildParentReport({
  overview: ov,
  learner: a,
  details,
  cal,
  now = new Date(),
}: {
  overview: LearningOverview;
  learner: LearnerSummary;
  details: LearnerDetails;
  cal: LearningCalendar;
  now?: Date;
}): ParentReport {
  const courses = a.tracks.map((t) => ({
    track: ov.tracks[t.track] ?? '',
    started: t.started,
    completed: t.completed,
    avgProgress: t.progress,
  }));
  const scores = (details.learners[a.id]?.scores ?? []).map(
    ([d, score, content]) => ({
      date: isoDay(cal, d),
      track: ov.tracks[contentMeta(details, content)[2]] ?? '',
      score,
    }),
  );
  const avgScore = round1(mean(scores.map((s) => s.score)));
  const from = isoDay(cal, a.firstDay);
  const to = isoDay(cal, a.lastDay);
  const dot = (iso: string) => iso.replaceAll('-', '.');
  // DEFAULT: 한 줄 요약 문장 틀
  const summary =
    `${a.id} 학습자는 ${dot(from)}부터 ${dot(to)}까지 콘텐츠 ${a.started}개를 학습했고 ${a.completed}개를 완료했어요.` +
    (courses[0] ? ` 가장 많이 학습한 강의는 ${courses[0].track}예요.` : '') +
    (avgScore != null
      ? ` 퀴즈 평균은 ${avgScore.toFixed(1)}점이에요.`
      : ' 아직 제출한 퀴즈는 없어요.');
  return {
    kind: 'lms_parent',
    generatedAt: now.toISOString(),
    learnerId: a.id,
    consent: a.consent,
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
