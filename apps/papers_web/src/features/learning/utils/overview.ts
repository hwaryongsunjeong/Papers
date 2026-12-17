// 전체 학습자 보기 계산(순수 함수). 화면 컴포넌트는 이 결과만 그린다.
import {
  learningMetrics,
  type LearnerSummary,
  type LearningOverview,
} from '../schemas/learning';
import { learnersInFilter, type LearningFilter } from './filters';
import {
  DEVICES,
  LEVEL_KEYS,
  EVENT_NAMES,
  num,
  pct,
  sum,
  type LearningCalendar,
} from './format';

export const metricIndex = (name: (typeof learningMetrics)[number]) =>
  4 + learningMetrics.indexOf(name);

export type Delta = { text: string; tone: 'up' | 'down' | '' };
/** 증감 배지. good > 0이면 오를수록 좋은 지표 */
export function delta(
  v: number | null,
  unit: '%' | '%p' | '점',
  good = 1,
): Delta | null {
  if (v == null || !Number.isFinite(v)) return null;
  const up = v >= 0;
  const tone = Math.abs(v) < 1e-9 ? '' : up === good > 0 ? 'up' : 'down';
  const size =
    unit === '%'
      ? pct(Math.abs(v))
      : unit === '%p'
        ? (Math.abs(v) * 100).toFixed(1) + '%p'
        : Math.abs(v).toFixed(1) + unit;
  return { text: `${up ? '▲' : '▼'} ${size}`, tone };
}

export type Kpi = {
  label: string;
  value: string;
  unit: string;
  delta: Delta | null;
  foot: string;
  spark: (number | null)[];
  sparkLabel: string;
};
export type Insight = {
  label: string;
  lead: string;
  em: string;
  tail: string;
  detail: string;
};

export const dimensionOf = (
  overview: Pick<LearningOverview, 'tracks'>,
  f: LearningFilter,
) => ({
  track: f.track ? overview.tracks.indexOf(f.track) : -1,
  level: f.level ? LEVEL_KEYS.indexOf(f.level) : -1,
  device: f.device ? DEVICES.indexOf(f.device) : -1,
});

export function overviewModel(
  ov: LearningOverview,
  learners: readonly LearnerSummary[],
  f: LearningFilter,
  cal: LearningCalendar,
) {
  const dm = dimensionOf(ov, f);
  const dim = (c: number[]) =>
    (dm.track < 0 || c[1] === dm.track) &&
    (dm.level < 0 || c[2] === dm.level) &&
    (dm.device < 0 || c[3] === dm.device);
  const per = (name: (typeof learningMetrics)[number]) => {
    const i = metricIndex(name);
    const out = ov.weeks.map(() => 0);
    for (const c of ov.cells) if (dim(c)) out[c[0]] += c[i];
    return out;
  };
  const ev = per('events'),
    pairs = per('pairs'),
    done = per('reachComplete'),
    ss = per('scoreSum'),
    sc = per('scoreCount');
  const R = (arr: number[]) => sum(arr.slice(f.from, f.to + 1));
  const span = f.to - f.from + 1,
    pf = f.from - span,
    hasPrev = pf >= 0;
  const P = (arr: number[]) => (hasPrev ? sum(arr.slice(pf, f.from)) : 0);
  const active = learnersInFilter(learners, ov, f).length;
  const prevActive = hasPrev
    ? learnersInFilter(learners, ov, { ...f, from: pf, to: f.from - 1 }).length
    : 0;
  const rate = R(pairs) ? R(done) / R(pairs) : null;
  const prate = hasPrev && P(pairs) ? P(done) / P(pairs) : null;
  const avg = R(sc) ? R(ss) / R(sc) : null;
  const pavg = hasPrev && P(sc) ? P(ss) / P(sc) : null;
  const events = R(ev);
  const prevTxt = hasPrev ? '직전 같은 기간 대비' : '비교할 직전 기간 없음';
  const kpis: Kpi[] = [
    {
      label: '학습 이벤트',
      value: num(events),
      unit: '건',
      delta: hasPrev && P(ev) ? delta(events / P(ev) - 1, '%') : null,
      foot: prevTxt,
      spark: ev,
      sparkLabel: '주차별 학습 이벤트',
    },
    {
      label: '활동 학습자',
      value: num(active),
      unit: '명',
      delta: hasPrev && prevActive ? delta(active / prevActive - 1, '%') : null,
      foot: `등록 ${num(ov.meta.registeredLearners)}명 중`,
      spark: ov.weeklyLearners,
      sparkLabel: '주차별 활동 학습자',
    },
    {
      label: '완료율',
      value: pct(rate),
      unit: '',
      delta: prate != null && rate != null ? delta(rate - prate, '%p') : null,
      foot: `시작 ${num(R(pairs))}건 중 완료 ${num(R(done))}건`,
      spark: pairs.map((p, i) => (p ? done[i] / p : null)),
      sparkLabel: '주차별 완료율',
    },
    {
      label: '평균 퀴즈 점수',
      value: avg == null ? '–' : avg.toFixed(1),
      unit: '점',
      delta: pavg != null && avg != null ? delta(avg - pavg, '점') : null,
      foot: '100점 만점 · 보조 지표',
      spark: ss.map((s, i) => (sc[i] ? s / sc[i] : null)),
      sparkLabel: '주차별 평균 점수',
    },
  ];

  // 핵심 발견(전체 기간): 가장 크게 줄어든 주, 활동 등급별 완료율, 멈춘 진도
  // 마지막(덜 찬) 주는 비교하지 않고, 학습자 0명인 주와는 비교하지 않는다
  const w = ov.weeklyLearners;
  const drop = (i: number) =>
    w[i - 1] ? (w[i - 1] - w[i]) / w[i - 1] : -Infinity;
  let k = 1;
  for (let i = 2; i < w.length - 1; i++) if (drop(i) > drop(k)) k = i;
  const after = w.slice(k + 1, w.length - 1);
  const ratio = (x: [number, number]) => (x[0] ? x[1] / x[0] : 0);
  const fa = ov.insights.activityFactor.map(ratio),
    ft = ov.insights.trackFactor.map(ratio);
  const st = ov.insights.stalled,
    stTot = sum(st),
    mid = sum(st.slice(1, 5));
  const insights: Insight[] = [
    {
      label: '활동 추이',
      lead: `${k + 1}주차부터 활동 학습자 `,
      em: `${pct(w[k - 1] ? drop(k) : null, 0)} 감소`,
      tail: '',
      // 뒤에 온전한 주가 없으면 "이후 주차" 문장을 뺀다(0명으로 보이지 않게)
      detail:
        `${num(w[k - 1])}명 → ${num(w[k])}명.` +
        (after.length
          ? ` 이후 주차도 ${num(sum(after) / after.length)}명 안팎에 머물러요.`
          : ''),
    },
    {
      label: '완료 요인',
      lead: '활동 등급이 완료율을 ',
      em: `${(fa[0] ? fa[2] / fa[0] : 0).toFixed(1)}배`,
      tail: ' 가른다',
      detail: `높음 ${pct(fa[2])} · 낮음 ${pct(fa[0])}. 강의 간 차이는 ${((Math.max(...ft) - Math.min(...ft)) * 100).toFixed(1)}%p뿐이에요.`,
    },
    {
      label: '멈춘 지점',
      lead: '미완료의 ',
      em: pct(stTot ? mid / stTot : null, 0),
      tail: '가 진도 10~49%에서 멈춤',
      detail: `80% 넘게 하고 멈춘 완료 직전 학습이 ${num(ov.insights.nearComplete.length)}건이에요.`,
    },
  ];

  // 데이터 품질과 신뢰도(선택 기간)
  const R2 = (arr: number[]) => sum(arr.slice(f.from, f.to + 1));
  // 집계 전에 걸러진 로그(집계 칸에 없음)
  const filtered = [
    { label: '등록 안 된 학습자', value: R2(ov.quality.unknownLearner) },
    { label: '등록 안 된 콘텐츠', value: R2(ov.quality.unknownContent) },
    { label: '점수 범위 오류', value: R2(ov.quality.scoreOutOfRange) },
    { label: '진도율 범위 오류', value: R2(ov.quality.progressOutOfRange) },
  ];
  // 가입일보다 앞선 로그는 집계 칸에 이미 들어 있다
  const beforeJoin = R2(ov.insights.beforeJoin);
  const quality = [
    ...filtered,
    { label: '가입일보다 앞선 로그', value: beforeJoin },
  ];
  const rangeLogs = ov.cells
    .filter((c) => c[0] >= f.from && c[0] <= f.to)
    .reduce((s, c) => s + c[metricIndex('events')], 0);
  const bad = sum(quality.map((q) => q.value));
  // 분모 = 집계된 로그 + 걸러진 로그. 가입 전 로그는 두 번 세지 않는다
  const total = rangeLogs + sum(filtered.map((q) => q.value));
  const reliability = rangeLogs ? Math.max(0, 1 - bad / total) : 1;

  // 일별 값(선택 기간): 학습자 수(달력)와 필터를 적용한 이벤트 수(활동량)
  const d0 = f.from * 7,
    d1 = Math.min(cal.days - 1, f.to * 7 + 6);
  const dayEvents = Array(d1 - d0 + 1).fill(0);
  for (const c of ov.daily.cells)
    if (c[0] >= d0 && c[0] <= d1 && dim(c)) dayEvents[c[0] - d0] += c[4];
  const gaps: [number, number][] = [];
  for (let o = d0; o <= d1; o++)
    if (!ov.daily.learners[o]) {
      const g = gaps.at(-1);
      if (g && g[1] === o - 1) g[1] = o;
      else gaps.push([o, o]);
    }
  const gapText = gaps.length
    ? ` ${gaps.map((g) => (g[0] === g[1] ? cal.md(g[0]) : cal.md(g[0]) + '–' + cal.md(g[1]))).join(', ')}는 원본에 로그가 없어요.`
    : '';

  // 이벤트 종류·트랙별 이벤트(트랙 축 차트는 트랙 필터를 적용하지 않는다)
  const inRange = ov.cells.filter((c) => c[0] >= f.from && c[0] <= f.to);
  const okLevelDevice = (c: number[]) =>
    (dm.level < 0 || c[2] === dm.level) &&
    (dm.device < 0 || c[3] === dm.device);
  const eventTypes = (
    ['evStart', 'evVideo', 'evProgress', 'evQuiz', 'evComplete'] as const
  ).map((key, i) => ({
    label: EVENT_NAMES[i],
    value: inRange.filter(dim).reduce((s, c) => s + c[metricIndex(key)], 0),
  }));
  const trackEvents = ov.tracks.map((t, i) => ({
    label: t,
    value: inRange
      .filter((c) => c[1] === i && okLevelDevice(c))
      .reduce((s, c) => s + c[metricIndex('events')], 0),
  }));
  const allScore =
    sum(ov.cells.map((c) => c[metricIndex('scoreSum')])) /
    Math.max(1, sum(ov.cells.map((c) => c[metricIndex('scoreCount')])));

  return {
    empty: events === 0,
    events,
    kpis,
    insights,
    reliability,
    bad,
    quality: quality.map((q) => ({
      ...q,
      share: rangeLogs ? q.value / total : null,
    })),
    calendar: { d0, learners: ov.daily.learners.slice(d0, d1 + 1) },
    activity: { d0, values: dayEvents, gapText },
    donut: { done: R(done), total: R(pairs) },
    rate: {
      from: f.from,
      pairs: pairs.slice(f.from, f.to + 1),
      done: done.slice(f.from, f.to + 1),
    },
    stalled: { bins: st, near: ov.insights.nearComplete.length },
    eventTypes,
    trackEvents,
    allScore,
  };
}
export type OverviewModel = ReturnType<typeof overviewModel>;
