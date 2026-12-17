// 학습자 상세 기록이 필요한 계산(산점도, 일별 점수, 완료 목록, 날짜별 학습자).
import type {
  LearnerDetails,
  LearnerSummary,
  LearningOverview,
} from '../schemas/learning';
import type { LearningFilter } from './filters';
import {
  CONTENT_TYPES,
  LEVEL_NAMES,
  mean,
  num,
  type LearningCalendar,
} from './format';

export type Dims = { track: number; level: number; device: number };
export type ScorePoint = { d: number; v: number; in: boolean; tip: string };
export type ScatterPoint = { x: number; y: number; tip: string };

const NONE: [number, number, number] = [-1, -1, -1];
export const contentMeta = (details: LearnerDetails, n: number) =>
  details.contents[String(n)] ?? NONE;
export const contentLabel = (
  details: LearnerDetails,
  tracks: readonly string[],
  n: number,
) => {
  const m = details.contents[String(n)];
  return m
    ? `${tracks[m[2]]} · ${LEVEL_NAMES[m[1]]} · ${CONTENT_TYPES[m[0]]}`
    : '–';
};
/** 첫 완료일이 선택 기간 안인 콘텐츠 기록 */
export const doneIn = (
  c: readonly number[],
  f: Pick<LearningFilter, 'from' | 'to'>,
  cal: LearningCalendar,
) => c[6] >= 0 && cal.weekOfDay(c[6]) >= f.from && cal.weekOfDay(c[6]) <= f.to;
const matches = (m: readonly number[], dm: Dims) =>
  (dm.track < 0 || m[2] === dm.track) && (dm.level < 0 || m[1] === dm.level);

/** 일별 평균 퀴즈 점수(전체 학습자, 트랙·난이도 필터 적용). 선택 기간 밖은 in=false */
export function dailyScorePoints(
  details: LearnerDetails,
  learners: readonly LearnerSummary[],
  f: LearningFilter,
  dm: Dims,
  cal: LearningCalendar,
): ScorePoint[] {
  const acc = new Map<number, [number, number]>();
  for (const a of learners) {
    const rec = details.learners[a.id];
    if (!rec) continue;
    for (const [day, score, content] of rec.scores) {
      if (!matches(contentMeta(details, content), dm)) continue;
      const e = acc.get(day) ?? [0, 0];
      e[0] += score;
      e[1] += 1;
      acc.set(day, e);
    }
  }
  return [...acc]
    .sort((p, q) => p[0] - q[0])
    .map(([d, [t, n]]) => ({
      d,
      v: t / n,
      in: cal.weekOfDay(d) >= f.from && cal.weekOfDay(d) <= f.to,
      tip: `${cal.dayLabel(d)} · 하루 평균 ${(t / n).toFixed(1)}점 · 퀴즈 ${num(n)}회`,
    }));
}

/** 학습자 한 명 = 한 점: 기간 이벤트 수 × 평균 퀴즈 점수 */
export function learnerScatter(
  details: LearnerDetails,
  learners: readonly LearnerSummary[],
  f: LearningFilter,
  dm: Dims,
  cal: LearningCalendar,
): ScatterPoint[] {
  const pts: ScatterPoint[] = [];
  for (const a of learners) {
    const rec = details.learners[a.id];
    if (!rec) continue;
    const x = rec.weekEvents.reduce(
      (t, v, w) => t + (w >= f.from && w <= f.to ? v : 0),
      0,
    );
    const list = rec.scores.filter(([day, , content]) => {
      const w = cal.weekOfDay(day);
      return (
        w >= f.from && w <= f.to && matches(contentMeta(details, content), dm)
      );
    });
    if (!list.length) continue;
    const y = mean(list.map((s) => s[1]))!;
    pts.push({
      x,
      y,
      tip: `${a.id} · 이벤트 ${num(x)}건 · 평균 ${y.toFixed(1)}점 (퀴즈 ${list.length}회)`,
    });
  }
  return pts;
}

/**
 * 선택 기간에 콘텐츠를 1개 이상 완료한(첫 완료일이 기간 안) 학습자 [id, 완료, 시작] (완료 많은 순).
 * 기기 필터가 있으면 시작은 기간 안에 그 기기로 학습한 콘텐츠, 완료는 첫 완료 기기가 그 기기인 콘텐츠만 센다.
 */
export function completedLearners(
  details: LearnerDetails,
  learners: readonly LearnerSummary[],
  f: LearningFilter,
  dm: Dims,
  cal: LearningCalendar,
) {
  const rows: { id: string; done: number; started: number }[] = [];
  const inRange = (day: number) =>
    cal.weekOfDay(day) >= f.from && cal.weekOfDay(day) <= f.to;
  for (const a of learners) {
    const rec = details.learners[a.id];
    if (!rec) continue;
    const onDevice =
      dm.device < 0
        ? null
        : new Set(
            rec.contentDaily
              .filter((e) => e[4] === dm.device && inRange(e[0]))
              .map((e) => e[1]),
          );
    let done = 0,
      started = 0;
    for (const c of rec.contents) {
      if (cal.weekOfDay(c[4]) < f.from || cal.weekOfDay(c[3]) > f.to) continue;
      if (!matches(contentMeta(details, c[0]), dm)) continue;
      if (onDevice && !onDevice.has(c[0])) continue;
      started += 1;
      if (doneIn(c, f, cal) && (!onDevice || c[7] === dm.device)) done += 1;
    }
    if (done) rows.push({ id: a.id, done, started });
  }
  return rows.sort(
    (p, q) =>
      q.done - p.done || q.started - p.started || p.id.localeCompare(q.id),
  );
}

/** 완료 직전(80% 이상에서 멈춘) 학습: 기간·트랙·난이도 필터 */
export function nearCompleteRows(
  ov: LearningOverview,
  f: LearningFilter,
  dm: Dims,
  cal: LearningCalendar,
) {
  return ov.insights.nearComplete.filter((n) => {
    const w = cal.weekOfDay(n.lastDay);
    return (
      w >= f.from &&
      w <= f.to &&
      (dm.track < 0 || n.track === dm.track) &&
      (dm.level < 0 || n.level === dm.level)
    );
  });
}

/** 날짜 오프셋별 그날 학습한 학습자 [id, 이벤트, 완료] (이벤트 많은 순) */
export function learnersByDay(details: LearnerDetails, days: number) {
  const index = Array.from(
    { length: days },
    () => [] as [string, number, number][],
  );
  for (const [id, rec] of Object.entries(details.learners))
    for (const [day, events, done] of rec.daily)
      index[day]?.push([id, events, done]);
  for (const list of index)
    list.sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1));
  return index;
}
