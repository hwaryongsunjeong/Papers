// Recharts에 넘기는 행 만들기(순수 함수). 그림은 components/의 shadcn chart가 그린다(ADR-20261212).
import type { ScorePoint } from './details';
import { num, pct, shortDate, type LearningCalendar } from './format';

/** 공용 TipBox(components/common/ChartTip)에 넘기는 툴팁 내용 */
export type Tip = { title: string; rows: { label: string; value: string }[] };

/** 'A · B · C' 툴팁 문구를 제목(A)과 줄(B, C)로 나눈다 */
export function splitTip(text: string): Tip {
  const [title, ...rest] = text.split(' · ');
  return { title, rows: rest.map((label) => ({ label, value: '' })) };
}

/** 가로 막대: 행동 유형별 건수 */
export function typeBarRows(rows: readonly { label: string; value: number }[]) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  if (!total) return [];
  return rows.map((r) => ({
    label: r.label,
    value: r.value,
    text: `${num(r.value)}건 · ${pct(r.value / total, 0)}`,
    tip: {
      title: r.label,
      rows: [
        { label: '건수', value: `${num(r.value)}건` },
        { label: '전체 대비', value: pct(r.value / total) },
      ],
    } satisfies Tip,
  }));
}

/** 세로 막대 칸. mark: 칸 위에 값을 쓸지, 0건이면 점만 찍을지 */
export function columnRows(
  bins: readonly number[],
  opts: {
    label: (i: number) => string;
    tip: (n: number, i: number) => Tip;
    highlight: (i: number) => boolean;
    showValue: (n: number, i: number) => boolean;
  },
) {
  return bins.map((n, i) => ({
    key: i,
    label: opts.label(i),
    value: n,
    highlight: opts.highlight(i),
    mark: !opts.showValue(n, i)
      ? ('none' as const)
      : n
        ? ('value' as const)
        : ('dot' as const),
    tip: opts.tip(n, i),
  }));
}

const FUNNEL = ['강의 시작', '영상 시작', '퀴즈 제출', '강의 완료'] as const;
/** 학습 단계 흐름: 시작한 콘텐츠 대비 비율 */
export function funnelRows(funnel: readonly number[]) {
  const base = funnel[0] || 1;
  return FUNNEL.map((name, i) => {
    const count = funnel[i] ?? 0;
    const share = Math.round((count / base) * 100);
    return {
      name,
      count,
      share,
      text: `${count}개 · ${share}%`,
      tip: {
        title: name,
        rows: [
          { label: '콘텐츠', value: `${count}개` },
          { label: '시작한 콘텐츠 대비', value: `${share}%` },
        ],
      } satisfies Tip,
    };
  });
}

// 필드 이름은 SVG 속성(d, in 등)과 겹치지 않게 둔다. Recharts가 점 요소에 그대로 붙인다
export type ScoreRow = {
  day: number;
  v: number | null;
  inRange: boolean;
  /** 선으로 잇는 값. 기간 밖 점과 끊는 자리는 null */
  line: number | null;
  tip: Tip | null;
};
/** 점수 추이: 기간 안 점만 선으로 잇는다. brk면 하루 넘게 빈 곳에 빈 행을 넣어 선을 끊는다 */
export function scoreRows(points: readonly ScorePoint[], brk: boolean) {
  const sorted = [...points].sort((a, b) => a.d - b.d);
  const out: ScoreRow[] = [];
  let prevIn: ScorePoint | null = null;
  for (const p of sorted) {
    if (brk && p.in && prevIn && p.d - prevIn.d > 1)
      out.push({
        day: (prevIn.d + p.d) / 2,
        v: null,
        inRange: false,
        line: null,
        tip: null,
      });
    out.push({
      day: p.d,
      v: p.v,
      inRange: p.in,
      line: p.in ? p.v : null,
      tip: splitTip(p.tip),
    });
    if (p.in) prevIn = p;
  }
  return out;
}

/** 주차별 완료율: 시작 조합이 없는 주는 null(선이 끊긴다). part = 7일이 안 되는 주 */
export function rateRows(
  pairs: readonly number[],
  done: readonly number[],
  from: number,
  cal: LearningCalendar,
) {
  return pairs.map((p, i) => {
    const w = from + i,
      part = cal.partial(w),
      rate = p ? done[i] / p : null;
    return {
      i,
      label: `${w + 1}주${part ? '*' : ''}`,
      sub: shortDate(cal.weeks[w].start),
      rate,
      part,
      tip: {
        title: `${w + 1}주차 (${cal.weekLabel(w)})`,
        rows: [
          { label: '처음 기록된 조합', value: `${num(p)}개` },
          { label: '그중 완료', value: `${num(done[i])}개` },
          { label: '완료율', value: pct(rate, 1) },
          ...(part ? [{ label: '기간', value: `${cal.weekDays(w)}일치` }] : []),
        ],
      } satisfies Tip,
    };
  });
}

/** 강의별 성취도(레이더): 기록이 없는 강의는 null */
export function radarRows(
  rows: readonly { label: string; value: number | null; count: number }[],
) {
  return rows.map((r) => ({
    label: r.label,
    value: r.value,
    tip: {
      title: r.label,
      rows:
        r.value == null
          ? [{ label: '퀴즈', value: '기록 없음' }]
          : [
              { label: '평균', value: `${r.value.toFixed(1)}점` },
              { label: '퀴즈', value: `${num(r.count)}회` },
            ],
    } satisfies Tip,
  }));
}

/** 강의 완료 현황(도넛): 완료와 나머지 */
export function donutRows(done: number, total: number, unit: string) {
  const rest = Math.max(0, total - done);
  return [
    {
      key: 'done' as const,
      value: done,
      tip: { title: `완료 ${num(done)}${unit}`, rows: [] } satisfies Tip,
    },
    {
      key: 'rest' as const,
      value: rest,
      tip: {
        title: `완료 기록 없음 ${num(rest)}${unit}`,
        rows: [],
      } satisfies Tip,
    },
  ];
}

/**
 * 강의별 활동 비중(트리맵): 큰 순. 차이가 잘 보이도록 면적(size)은 값의 제곱이다.
 * heat = 가장 작은 값 0 ~ 가장 큰 값 1(색 진하기)
 */
export function treemapRows(rows: readonly { label: string; value: number }[]) {
  const items = rows
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  const total = items.reduce((s, r) => s + r.value, 0);
  if (!total) return [];
  const max = items[0].value,
    min = items.at(-1)!.value;
  return items.map((r) => ({
    name: r.label,
    value: r.value,
    size: r.value * r.value,
    share: r.value / total,
    heat: max > min ? (r.value - min) / (max - min) : 1,
  }));
}

/** KPI 카드의 작은 추이선: 숫자가 두 개 이상일 때만 그린다 */
export function sparkRows(values: readonly (number | null)[]) {
  const rows = values.map((v, i) => ({
    i,
    v: v != null && Number.isFinite(v) ? v : null,
  }));
  return rows.filter((r) => r.v != null).length < 2 ? [] : rows;
}
