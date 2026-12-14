// 차트 모양 계산(순수 함수): 활동량 묶음, 트리맵 배치, 색 농도.
import { num, type LearningCalendar } from './format';

export type ActivityUnit = 'day' | 'week' | 'month';
export const ACTIVITY_UNITS: [ActivityUnit, string][] = [
  ['day', '일별'],
  ['week', '주별'],
  ['month', '월별'],
];
export type Bucket = {
  v: number;
  part: boolean;
  label: string;
  sub?: string;
  tip: string;
};

/** 일별 값을 일·주·월 묶음으로. part = 일부 날짜만 있는 구간 */
export function activityBuckets(
  unit: ActivityUnit,
  vals: readonly number[],
  d0: number,
  cal: LearningCalendar,
): Bucket[] {
  if (unit === 'day')
    return vals.map((v, i) => ({
      v,
      part: false,
      label: cal.md(d0 + i),
      tip: `${cal.dayLabel(d0 + i)} · 이벤트 ${num(v)}건`,
    }));
  const groups = new Map<
    number,
    { k: number; v: number; days: number; from: number; to: number; d: Date }
  >();
  vals.forEach((v, i) => {
    const off = d0 + i,
      d = cal.dateOf(off),
      k =
        unit === 'week'
          ? Math.floor(off / 7)
          : d.getUTCFullYear() * 12 + d.getUTCMonth();
    let g = groups.get(k);
    if (!g) groups.set(k, (g = { k, v: 0, days: 0, from: off, to: off, d }));
    g.v += v;
    g.days += 1;
    g.to = off;
  });
  return [...groups.values()].map((g) => {
    const avg = g.days ? Math.round(g.v / g.days) : 0;
    const range = `${cal.md(g.from)}–${cal.md(g.to)}`;
    if (unit === 'week') {
      const part = g.days < 7;
      return {
        v: g.v,
        part,
        label: `${g.k + 1}주${part ? '*' : ''}`,
        sub: cal.md(g.from),
        tip: `${g.k + 1}주차 (${range}) · 이벤트 ${num(g.v)}건 · 하루 평균 ${num(avg)}건${part ? ` · ${g.days}일치` : ''}`,
      };
    }
    const y = g.d.getUTCFullYear(),
      mo = g.d.getUTCMonth(),
      part = g.days < new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    return {
      v: g.v,
      part,
      label: `${mo + 1}월${part ? '*' : ''}`,
      tip: `${y}.${String(mo + 1).padStart(2, '0')} (${range}) · 이벤트 ${num(g.v)}건 · 하루 평균 ${num(avg)}건${part ? ` · ${g.days}일치` : ''}`,
    };
  });
}

export type TreemapBox = {
  label: string;
  value: number;
  share: number;
  x: number;
  y: number;
  w: number;
  h: number;
  heat: number;
};
/**
 * 큰 순으로 반씩 나누는 트리맵(퍼센트 좌표). 차이가 잘 보이도록 면적은 값의 제곱에 비례한다.
 * aspect = 영역의 가로:세로 비(기본 7:4)
 */
export function treemapLayout(
  rows: readonly { label: string; value: number }[],
  aspect = 7 / 4,
): TreemapBox[] {
  const items = rows
    .filter((r) => r.value > 0)
    .map((r) => ({ ...r, area: r.value * r.value }))
    .sort((a, b) => b.value - a.value);
  const total = items.reduce((s, r) => s + r.value, 0);
  if (!total) return [];
  const max = items[0].value,
    min = items.at(-1)!.value;
  const heat = (v: number) => (max > min ? (v - min) / (max - min) : 1);
  const out: TreemapBox[] = [];
  const split = (
    list: typeof items,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    if (list.length === 1) {
      const d = list[0];
      out.push({
        label: d.label,
        value: d.value,
        share: d.value / total,
        x,
        y,
        w,
        h,
        heat: heat(d.value),
      });
      return;
    }
    const T = list.reduce((a, d) => a + d.area, 0);
    let i = 1,
      s = list[0].area;
    while (i < list.length - 1 && s < T / 2) s += list[i++].area;
    const r = s / T;
    if (w * aspect >= h) {
      split(list.slice(0, i), x, y, w * r, h);
      split(list.slice(i), x + w * r, y, w * (1 - r), h);
    } else {
      split(list.slice(0, i), x, y, w, h * r);
      split(list.slice(i), x, y + h * r, w, h * (1 - r));
    }
  };
  split(items, 0, 0, 100, 100);
  return out;
}

/**
 * 버건디 농도 칸 배경: h(0~1) 비율로 브랜드색을 섞는다.
 * 바탕 #faf7f7(아주 옅은 버건디)은 맞는 토큰이 없어 값으로 둔다. 흰 카드 위에서 빈 칸이 보이게 하려는 색이다.
 */
export const heatColor = (h: number, scale = 88, base = 0) =>
  `color-mix(in oklab, var(--pb-brand) ${(base + h * scale).toFixed(1)}%, #faf7f7)`;

/** SVG 차트 색(디자인 토큰) */
export const chartColors = {
  brand: 'var(--pb-brand)',
  brandSoft: 'var(--pb-brand-soft)',
  line: 'var(--pb-border)',
  soft: 'var(--pb-surface-muted)',
  quiet: 'var(--pb-neutral)',
  muted: 'var(--pb-text-muted)',
  ink: 'var(--pb-text-primary)',
  ink2: 'var(--pb-text-secondary)',
  card: 'var(--pb-surface)',
  warn: 'var(--pb-warning)',
  ok: 'var(--pb-success)',
} as const;
/** 브랜드색과 카드색을 섞은 연한 버건디 */
export const brandTint = (percent: number) =>
  `color-mix(in oklab, var(--pb-brand) ${percent}%, var(--pb-surface))`;
