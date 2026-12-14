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

const weekMask = (from: number, to: number) => {
  let m = 0;
  for (let w = Math.max(0, from); w <= to; w++) m |= 1 << w;
  return m;
};

/**
 * CSV·통합본·학부모용 버튼을 막을지. 데이터가 없거나 신원 확인 전이거나
 * 선택 범위에 로그가 없으면 막는다(학습자를 고른 경우는 개인 화면이라 막지 않는다).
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
  const noLogs = empty && !learnerSelected;
  return {
    off: !hasData || !ready || noLogs,
    hint: noLogs ? '배달된 학습 로그가 없어요.' : undefined,
  };
}

/** 기간 안에 활동했고 트랙·기기 필터에 맞는 학습자. q는 ID 검색어. */
export function learnersInFilter(
  learners: readonly LearnerSummary[],
  overview: Pick<LearningOverview, 'tracks'>,
  filter: Pick<LearningFilter, 'from' | 'to' | 'track' | 'device'>,
  q = '',
) {
  const mask = weekMask(filter.from, filter.to);
  const track = filter.track ? overview.tracks.indexOf(filter.track) : -1;
  const device = filter.device ? DEVICES.indexOf(filter.device) : -1;
  const search = q
    .trim()
    .toLowerCase()
    .replace(/^learner0*/, '');
  return learners.filter(
    (a) =>
      a.weeks & mask &&
      (track < 0 || a.tracks.some((t) => t.track === track)) &&
      (device < 0 || a.device === device) &&
      (!search || a.id.toLowerCase().includes(search)),
  );
}
