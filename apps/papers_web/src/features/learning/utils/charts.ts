// 차트 모양 계산(순수 함수): 활동량 묶음, 색 농도.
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
        label: `${g.k + 1}주`,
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
      label: `${groups.size > 12 ? String(y).slice(2) + '.' : ''}${mo + 1}월`,
      tip: `${y}.${String(mo + 1).padStart(2, '0')} (${range}) · 이벤트 ${num(g.v)}건 · 하루 평균 ${num(avg)}건${part ? ` · ${g.days}일치` : ''}`,
    };
  });
}

/**
 * 버건디 농도 칸 배경: h(0~1) 비율로 브랜드색을 섞는다.
 * 바탕 #faf7f7(아주 옅은 버건디)은 맞는 토큰이 없어 값으로 둔다. 흰 카드 위에서 빈 칸이 보이게 하려는 색이다.
 */
export const heatColor = (h: number, scale = 88, base = 0) =>
  `color-mix(in oklab, var(--pb-brand) ${(base + h * scale).toFixed(1)}%, #faf7f7)`;

/** 브랜드색과 카드색을 섞은 연한 버건디 */
export const brandTint = (percent: number) =>
  `color-mix(in oklab, var(--pb-brand) ${percent}%, var(--pb-surface))`;

/**
 * 강의 완료 도넛·멈춘 진도 막대의 강조색. 진한 브랜드색이 무거워 70%로
 * 옅게 쓴다(12/21 사용자 결정, 흰 바탕 대비 4.6·회색 막대 대비 3.1)
 */
export const softBrand = brandTint(70);

// Paired background and text colors keep small calendar dates and tree labels legible.
const tones = [
  '#f5e9e9',
  '#eed8d9',
  '#e4c2c3',
  '#d7acaf',
  '#c99398',
  '#aa565f',
  '#99414d',
  '#892e3e',
  '#741d30',
];
export function heatTone(rank: number) {
  const index = Math.round(Math.max(0, Math.min(1, rank)) * (tones.length - 1));
  return {
    background: tones[index],
    color: index >= 5 ? '#ffffff' : '#18181b',
  };
}
