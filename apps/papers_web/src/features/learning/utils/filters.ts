// 대시보드 필터: URL 검색 파라미터가 원본이다(새로고침·링크 공유 때 그대로 열린다).
import type { LearnerSummary, LearningOverview } from '../schemas/learning';
import { DEVICES, LEVEL_KEYS } from './format';

export type LearningFilter = {
  /** 0부터 센 주차 */
  from: number;
  to: number;
  learner: string | null;
  track: string | null;
  level: (typeof LEVEL_KEYS)[number] | null;
  device: (typeof DEVICES)[number] | null;
};

const oneOf = <T extends string>(list: readonly T[], value: string | null) =>
  value && (list as readonly string[]).includes(value) ? (value as T) : null;

/** URL 값 → 필터. 데이터에 없는 값은 버리고, 주차는 범위 안으로 맞춘다. */
export function parseFilter(
  params: URLSearchParams,
  overview: Pick<LearningOverview, 'weeks' | 'tracks'>,
  learners: readonly Pick<LearnerSummary, 'id'>[],
): LearningFilter {
  const last = overview.weeks.length - 1;
  const week = (key: string, fallback: number) => {
    const raw = Number(params.get(key));
    return Number.isInteger(raw) && raw >= 1 && raw <= last + 1
      ? raw - 1
      : fallback;
  };
  let from = week('from', 0);
  let to = week('to', last);
  if (from > to) [from, to] = [to, from];
  const learner = params.get('learner');
  return {
    from,
    to,
    learner: learner && learners.some((l) => l.id === learner) ? learner : null,
    track: oneOf(overview.tracks, params.get('track')),
    level: oneOf(LEVEL_KEYS, params.get('level')),
    device: oneOf(DEVICES, params.get('device')),
  };
}

/** 필터 → URL 값. 기본값(전체 기간·전체)은 쓰지 않는다. */
export function filterToQuery(filter: LearningFilter, lastWeek: number) {
  const params = new URLSearchParams();
  if (filter.from > 0) params.set('from', String(filter.from + 1));
  if (filter.to < lastWeek) params.set('to', String(filter.to + 1));
  if (filter.learner) params.set('learner', filter.learner);
  if (filter.track) params.set('track', filter.track);
  if (filter.level) params.set('level', filter.level);
  if (filter.device) params.set('device', filter.device);
  return params.toString();
}

/**
 * 화면·CSV·통합본이 실제로 쓰는 필터. 학습자를 고르면 기기 필터는 쓰지 않는다
 * (개인 화면에서는 기기 선택이 잠긴다).
 */
export function effectiveFilter(f: LearningFilter): LearningFilter {
  return f.learner && f.device ? { ...f, device: null } : f;
}

/** 한쪽만 바꿔도 시작 ≤ 끝을 지킨다. */
export function applyFilter(
  current: LearningFilter,
  change: Partial<LearningFilter>,
) {
  const next = { ...current, ...change };
  if ('from' in change && change.from! > next.to) next.to = change.from!;
  if ('to' in change && change.to! < next.from) next.from = change.to!;
  return next;
}

export const isDefaultFilter = (f: LearningFilter, lastWeek: number) =>
  f.from === 0 &&
  f.to === lastWeek &&
  !f.learner &&
  !f.track &&
  !f.level &&
  !f.device;

/**
 * 문서·CSV 버튼을 막을지. 데이터가 없거나 신원 확인 전이면 모두 막는다.
 * CSV·통합본(off)은 선택 범위(학습자를 골랐으면 그 학습자)에 로그가 없으면 막는다(기획서 v8: 로그 1건 이상).
 * 학부모용(parentOff)은 대화상자에서 학습자를 다시 고르므로, 학습자를 고른 화면에서는 범위가 비어도 막지 않는다.
 */
export function learningActionsState({
  hasData,
  ready,
  empty,
  learnerSelected,
}: {
  hasData: boolean;
  ready: boolean;
  empty: boolean;
  learnerSelected: boolean;
}) {
  const notReady = !hasData || !ready;
  return {
    off: notReady || empty,
    parentOff: notReady || (empty && !learnerSelected),
    hint: empty ? '배달된 학습 로그가 없어요.' : undefined,
  };
}

/**
 * 선택 기간에 트랙·난이도·기기 필터에 맞는 로그가 1건 이상 있는 학습자(CSV의 고유 학습자와 같다).
 * 기기는 학습자가 실제로 쓴 기기다. q는 ID 검색어.
 */
export function learnersInFilter(
  learners: readonly LearnerSummary[],
  overview: Pick<LearningOverview, 'tracks'>,
  filter: Pick<LearningFilter, 'from' | 'to' | 'track' | 'level' | 'device'>,
  q = '',
) {
  const track = filter.track ? overview.tracks.indexOf(filter.track) : -1;
  const level = filter.level ? LEVEL_KEYS.indexOf(filter.level) : -1;
  const device = filter.device ? DEVICES.indexOf(filter.device) : -1;
  const hit = ([w, t, l, d]: readonly number[]) =>
    w >= filter.from &&
    w <= filter.to &&
    (track < 0 || t === track) &&
    (level < 0 || l === level) &&
    (device < 0 || d === device);
  const search = q
    .trim()
    .toLowerCase()
    .replace(/^learner0*/, '');
  return learners.filter(
    (a) =>
      a.cells.some(hit) && (!search || a.id.toLowerCase().includes(search)),
  );
}
