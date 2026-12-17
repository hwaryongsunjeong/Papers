// 학습자 한 명 보기 계산(순수 함수).
import type {
  LearnerDetails,
  LearnerSummary,
  LearningOverview,
} from '../schemas/learning';
import {
  contentLabel,
  contentMeta,
  doneIn,
  type Dims,
  type ScatterPoint,
  type ScorePoint,
} from './details';
import { effectiveFilter, type LearningFilter } from './filters';
import {
  EVENT_NAMES,
  LEVEL_KEYS,
  contentId,
  mean,
  num,
  pct,
  sum,
  type LearningCalendar,
} from './format';
import {
  delta,
  dimensionOf,
  metricIndex,
  type Insight,
  type Kpi,
} from './overview';

/**
 * 퀴즈 점수 분포 칸(10칸): 0번은 59점 이하, 1~8번은 60점부터 5점씩,
 * 9번은 100점. 55점 미만도 0번에 들어가므로 이름을 "59점 이하"로 쓴다
 */
export const scoreBin = (score: number) =>
  Math.max(0, Math.min(9, Math.floor((score - 55) / 5)));

/** 점수 분포 칸 이름: 가로축 글자(axis)와 툴팁 제목(title) */
export function scoreBinText(i: number) {
  if (i === 0) return { axis: '~59', title: '59점 이하' };
  if (i === 9) return { axis: '100', title: '100점' };
  const lo = 55 + i * 5;
  return { axis: String(lo), title: `${lo}~${lo + 4}점` };
}

/** 학습자의 선택 기간 이벤트 수(트랙·난이도 필터 적용). CSV 행 수와 같아야 한다 */
export function learnerRangeEvents(
  details: LearnerDetails,
  f: LearningFilter,
  dm: Dims,
  cal: LearningCalendar,
) {
  const rec = f.learner ? details.learners[f.learner] : undefined;
  if (!rec) return 0;
  return sum(
    rec.contentDaily
      .filter(([o, n]) => {
        const w = cal.weekOfDay(o);
        const m = contentMeta(details, n);
        return (
          w >= f.from &&
          w <= f.to &&
          (dm.track < 0 || m[2] === dm.track) &&
          (dm.level < 0 || m[1] === dm.level)
        );
      })
      .map((x) => x[2]),
  );
}

/**
 * 선택 범위의 로그 수: 학습자를 골랐으면 그 학습자(기기 필터 제외), 아니면 전체 보기 이벤트 수.
 * 학습자 기록이 아직 없으면 null. CSV·통합본 버튼과 통합본 만들기의 기준이다.
 */
export function rangeLogCount(
  ov: LearningOverview,
  details: LearnerDetails | undefined,
  filter: LearningFilter,
  cal: LearningCalendar,
  overview: { events: number },
) {
  const f = effectiveFilter(filter);
  if (!f.learner) return overview.events;
  return details
    ? learnerRangeEvents(details, f, dimensionOf(ov, f), cal)
    : null;
}

export function learnerModel(
  ov: LearningOverview,
  details: LearnerDetails,
  a: LearnerSummary,
  f: LearningFilter,
  dm: Dims,
  cal: LearningCalendar,
) {
  const rec = details.learners[a.id];
  const {
    weekEvents: wE,
    weekDone: wD,
    scores: scoresAll,
    contents: csAll,
    daily,
  } = rec;
  const meta = (n: number) => contentMeta(details, n);
  const label = (n: number) => contentLabel(details, ov.tracks, n);
  const inR = (w: number) => w >= f.from && w <= f.to;
  const dimC = (n: number) =>
    (dm.track < 0 || meta(n)[2] === dm.track) &&
    (dm.level < 0 || meta(n)[1] === dm.level);
  const cs = csAll.filter(
    (c) =>
      cal.weekOfDay(c[4]) >= f.from &&
      cal.weekOfDay(c[3]) <= f.to &&
      dimC(c[0]),
  );
  const scores = scoresAll.filter(
    (s) => inR(cal.weekOfDay(s[0])) && dimC(s[2]),
  );
  // 기간 안의 날짜별·콘텐츠별 이벤트(트랙·난이도 필터 전)
  const cdR = rec.contentDaily.filter(([o]) => inR(cal.weekOfDay(o)));
  const evR = learnerRangeEvents(details, { ...f, learner: a.id }, dm, cal);
  const activeR = wE.filter((e, i) => e && inR(i)).length;
  const isDone = (c: readonly number[]) => doneIn(c, f, cal);
  // 기간 끝 시점 상태: 단계·진도는 기간 끝까지의 최고값, 이벤트 수·학습 기간은 기간 안 값
  const atEnd = new Map(
    cs.map((c) => {
      const upTo = rec.contentDaily.filter(
        (e) => e[1] === c[0] && cal.weekOfDay(e[0]) <= f.to,
      );
      const inside = upTo.filter((e) => inR(cal.weekOfDay(e[0])));
      const done = c[6] >= 0 && cal.weekOfDay(c[6]) <= f.to;
      return [
        c[0],
        {
          stage: done ? 3 : Math.max(0, ...upTo.map((e) => e[5])),
          progress: Math.max(0, ...upTo.map((e) => e[3])),
          events: sum(inside.map((e) => e[2])),
          // 기간 안 활동이 없으면(기간을 건너뛴 콘텐츠) 학습 기간은 비워 둔다
          first: inside.length ? inside[0][0] : null,
          last: inside.length ? inside[inside.length - 1][0] : null,
        },
      ];
    }),
  );
  const endOf = (c: readonly number[]) => atEnd.get(c[0])!;
  const done = cs.filter(isDone).length;
  const avg = mean(scores.map((s) => s[1]));
  const total = (name: Parameters<typeof metricIndex>[0]) =>
    sum(ov.cells.map((c) => c[metricIndex(name)]));
  const allAvg = total('scoreSum') / Math.max(1, total('scoreCount'));
  const allRate = total('reachComplete') / Math.max(1, total('pairs'));
  // 활동 학습자 평균(학습 이벤트 KPI 비교용): 같은 기간·트랙·난이도로 활동한 학습자 1인당 이벤트 수
  const peers = Object.keys(details.learners)
    .map((id) => learnerRangeEvents(details, { ...f, learner: id }, dm, cal))
    .filter(Boolean);
  const avgR = peers.length ? sum(peers) / peers.length : 0;
  const activeW = wE.filter(Boolean).length;
  const peak = wE.indexOf(Math.max(...wE));
  const lastW = wE.findLastIndex((v) => v > 0);
  const m = (list: readonly (readonly number[])[]) =>
    mean(list.map((s) => s[1])) ?? 0;
  const half = Math.ceil(scoresAll.length / 2);
  const near = csAll.filter((c) => c[1] < 3 && c[2] >= 80);
  const insights: Insight[] = [
    {
      label: '활동 흐름',
      lead: `${activeW}개 주차 활동 · 가장 많이 한 주 `,
      em: `${peak + 1}주차`,
      tail: '',
      detail:
        lastW < cal.lastWeek
          ? `${lastW + 1}주차(${cal.weekLabel(lastW)}) 이후로는 기록이 없어요.`
          : '마지막 주차까지 활동했어요.',
    },
    {
      label: '완료',
      lead: `시작 ${num(csAll.length)}개 중 `,
      em: `${num(csAll.filter((c) => c[1] === 3).length)}개 완료`,
      tail: '',
      detail: near.length
        ? `80% 넘게 하고 멈춘 콘텐츠 ${near.length}개: ${near
            .slice(0, 3)
            .map((c) => contentId(c[0]))
            .join(', ')}${near.length > 3 ? ' 외' : ''}`
        : '80% 넘게 하고 멈춘 콘텐츠는 없어요.',
    },
    {
      label: '퀴즈',
      lead: scoresAll.length
        ? `퀴즈 ${scoresAll.length}회 · 평균 `
        : '제출한 퀴즈 없음',
      em: scoresAll.length ? `${m(scoresAll).toFixed(1)}점` : '',
      tail: '',
      detail:
        scoresAll.length >= 4
          ? `앞쪽 절반 ${m(scoresAll.slice(0, half)).toFixed(1)}점 → 뒤쪽 절반 ${m(scoresAll.slice(half)).toFixed(1)}점 · 전체 평균 ${allAvg.toFixed(1)}점`
          : `전체 평균은 ${allAvg.toFixed(1)}점이에요.`,
    },
  ];
  const wS = ov.weeks.map((_, w) =>
    mean(scoresAll.filter((s) => cal.weekOfDay(s[0]) === w).map((s) => s[1])),
  );
  const kpis: Kpi[] = [
    {
      label: '학습 이벤트',
      value: num(evR),
      unit: '건',
      delta: avgR ? delta(evR / avgR - 1, '%') : null,
      foot: '활동 학습자 평균 대비',
      spark: wE,
      sparkLabel: '주차별 이벤트',
    },
    {
      label: '활동 주차',
      value: String(activeR),
      unit: `/ ${f.to - f.from + 1}주`,
      delta: null,
      foot: `전체 기간 ${activeW}주 활동`,
      spark: wE.map((_, i, arr) => arr.slice(0, i + 1).filter(Boolean).length),
      sparkLabel: '누적 활동 주차',
    },
    {
      label: '완료율',
      value: pct(cs.length ? done / cs.length : null),
      unit: '',
      delta: cs.length ? delta(done / cs.length - allRate, '%p') : null,
      foot: `${num(cs.length)}개 중 ${num(done)}개 · 전체 평균 대비`,
      spark: wD,
      sparkLabel: '주차별 완료 수',
    },
    {
      label: '평균 퀴즈 점수',
      value: avg == null ? '–' : avg.toFixed(1),
      unit: '점',
      delta: avg == null ? null : delta(avg - allAvg, '점'),
      foot: `${scores.length}회 제출 · 전체 평균 대비`,
      spark: wS,
      sparkLabel: '주차별 평균 점수',
    },
  ];

  const nd = cal.days;
  const dE = Array(nd).fill(0),
    dD = Array(nd).fill(0),
    dQ = Array(nd).fill(0);
  for (const [o, e, c, q] of daily) {
    dE[o] = e;
    dD[o] = c;
    dQ[o] = q;
  }
  const d0 = f.from * 7,
    d1 = Math.min(nd - 1, f.to * 7 + 6);

  // 트랙·난이도 필터를 쓰지 않는 차트(선택 기간만)
  const sR = scoresAll.filter((s) => inR(cal.weekOfDay(s[0])));
  const csR = csAll.filter(
    (c) => cal.weekOfDay(c[4]) >= f.from && cal.weekOfDay(c[3]) <= f.to,
  );
  const radar = ov.tracks.map((t, i) => {
    const l = sR.filter((s) => meta(s[2])[2] === i);
    return { label: t, value: mean(l.map((s) => s[1])), count: l.length };
  });
  const trackEvents = ov.tracks.map((t, i) => ({
    label: t,
    value: sum(cdR.filter((x) => meta(x[1])[2] === i).map((x) => x[2])),
  }));
  const eventTypes = EVENT_NAMES.map((l, i) => ({
    label: l,
    value: sum(rec.eventTypes[i].filter((_, w) => inR(w))),
  }));
  const heat = ov.tracks.map((_, i) =>
    LEVEL_KEYS.map((__, d) => {
      const l = sR.filter((s) => meta(s[2])[2] === i && meta(s[2])[1] === d);
      return { value: mean(l.map((s) => s[1])), count: l.length };
    }),
  );
  const byDay = new Map<number, [number, number]>();
  for (const [d, v] of scoresAll) {
    const e = byDay.get(d) ?? [0, 0];
    e[0] += v;
    e[1] += 1;
    byDay.set(d, e);
  }
  const dayScores: ScorePoint[] = [...byDay]
    .sort((p, q) => p[0] - q[0])
    .map(([d, [t, n]]) => ({
      d,
      v: t / n,
      in: inR(cal.weekOfDay(d)),
      tip: `${cal.dayLabel(d)} · 하루 평균 ${(t / n).toFixed(1)}점 · 제출 ${n}회`,
    }));
  // 산점도: 기간 안 이벤트 수(가로) × 기간 안 퀴즈 평균(세로)
  const scatter: ScatterPoint[] = [];
  for (const c of csR) {
    const l = sR.filter((s) => s[2] === c[0]);
    if (!l.length) continue;
    const x = sum(cdR.filter((e) => e[1] === c[0]).map((e) => e[2]));
    const y = m(l);
    scatter.push({
      x,
      y,
      tip: `${contentId(c[0])} (${label(c[0])}) · 기간 안 이벤트 ${num(x)}건 · 평균 ${y.toFixed(1)}점 (퀴즈 ${l.length}회)`,
    });
  }

  // 강의별 진도율(트랙·난이도 필터 적용)
  const progress = ov.tracks
    .map((t, i) => {
      const l = cs.filter((c) => meta(c[0])[2] === i);
      return {
        label: t,
        started: l.length,
        done: l.filter(isDone).length,
        progress: l.length
          ? sum(l.map((c) => endOf(c).progress)) / l.length
          : 0,
        levels: LEVEL_KEYS.map((_, d) => {
          const x = l.filter((c) => meta(c[0])[1] === d);
          return {
            started: x.length,
            done: x.filter(isDone).length,
          };
        }),
      };
    })
    .filter((r) => r.started)
    .sort((p, q) => q.started - p.started);
  // 멈춘 지점: 기간 안에 완료하지 않은 콘텐츠를 기간 끝까지의 최고 진도로 센다(도넛과 같은 기준)
  const open = cs.filter((c) => !isDone(c));
  const stalled = Array(10).fill(0);
  for (const c of open)
    stalled[Math.min(9, Math.floor(endOf(c).progress / 10))] += 1;
  const dist = Array(10).fill(0);
  for (const s of scores) dist[scoreBin(s[1])] += 1;
  const trend: ScorePoint[] = scoresAll
    .filter((s) => dimC(s[2]))
    .map((s) => ({
      d: s[0],
      v: s[1],
      in: inR(cal.weekOfDay(s[0])),
      tip: `${cal.dayLabel(s[0])} · ${contentId(s[2])} (${label(s[2])}) · ${s[1]}점`,
    }));

  return {
    insights,
    kpis,
    allAvg,
    calendar: {
      d0,
      values: dE.slice(d0, d1 + 1),
      tip: (v: number, off: number) =>
        `학습 활동 ${num(v)}건 · 퀴즈 제출 ${num(dQ[off])}회${dD[off] ? ` · 콘텐츠 ${dD[off]}개 완료` : ''}`,
    },
    donut: { done, total: cs.length },
    activity: { d0, values: dE.slice(d0, d1 + 1) },
    radar,
    trackEvents,
    eventTypes,
    heat,
    dayScores,
    scatter,
    progress,
    stalled: { bins: stalled, incomplete: open.length },
    funnel: rec.funnel,
    trend,
    dist: { bins: dist, count: scores.length },
    contents: cs
      .map((c) => ({ id: contentId(c[0]), label: label(c[0]), ...endOf(c) }))
      .sort(
        (p, q) => (q.last ?? -1) - (p.last ?? -1) || q.progress - p.progress,
      ),
  };
}
export type LearnerModel = ReturnType<typeof learnerModel>;
