// 숫자·날짜 표기와 기간 계산. 날짜는 모두 데이터의 첫날(weeks[0].start, UTC)에서 센 "날짜 오프셋"을 쓴다.
import type { LearningOverview } from '../schemas/learning';

const DAY = 86_400_000;
export const WEEKDAYS = '일월화수목금토';
export const LEVEL_NAMES = ['기초', '중급', '심화'] as const;
export const LEVEL_KEYS = ['basic', 'intermediate', 'advanced'] as const;
export const ACTIVITY_NAMES = ['낮음', '보통', '높음'] as const;
export const DEVICES = ['Web', 'Android', 'iOS'] as const;
export const CONTENT_TYPES = ['영상', '읽기', '퀴즈', '실습'] as const;
export const STAGES = ['시작', '학습 중', '퀴즈 제출', '완료'] as const;
export const EVENT_NAMES = [
  '강의 시작',
  '영상 시작',
  '진도 갱신',
  '퀴즈 제출',
  '강의 완료',
] as const;

const p2 = (n: number) => String(n).padStart(2, '0');
export const num = (v: number) => Math.round(v).toLocaleString('ko-KR');
export const pct = (v: number | null | undefined, digits = 1) =>
  v == null || !Number.isFinite(v) ? '–' : (v * 100).toFixed(digits) + '%';
/** 'YYYY-MM-DD' → 'M/D' */
export const shortDate = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${+m}/${+d}`;
};
export const contentId = (n: number) => 'CONTENT_' + String(n).padStart(4, '0');
/** 학습자 ID의 숫자 부분(아바타 글자) */
export const learnerNo = (id: string) => String(+id.replace(/\D/g, '') || 0);
export const todayLabel = (now = new Date()) =>
  `${now.getFullYear()}.${p2(now.getMonth() + 1)}.${p2(now.getDate())}`;

/** 축 눈금용: v 이상인 1·2·2.5·5·10 × 10^n */
export function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export function pearson(pts: readonly { x: number; y: number }[]) {
  const n = pts.length;
  if (n < 3) return null;
  const ax = pts.reduce((s, p) => s + p.x, 0) / n;
  const ay = pts.reduce((s, p) => s + p.y, 0) / n;
  let c = 0,
    vx = 0,
    vy = 0;
  for (const p of pts) {
    const x = p.x - ax,
      y = p.y - ay;
    c += x * y;
    vx += x * x;
    vy += y * y;
  }
  return vx && vy ? c / Math.sqrt(vx * vy) : null;
}

export const sum = (list: readonly number[]) => list.reduce((s, v) => s + v, 0);
export const mean = (list: readonly number[]) =>
  list.length ? sum(list) / list.length : null;

/** 데이터 기간에 묶인 날짜 도우미. 화면마다 한 번 만든다. */
export function calendarOf(overview: Pick<LearningOverview, 'weeks'>) {
  const { weeks } = overview;
  const start = Date.parse(weeks[0].start + 'T00:00:00Z');
  const dateOf = (off: number) => new Date(start + off * DAY);
  const md = (off: number) => {
    const d = dateOf(off);
    return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
  };
  const weekLabel = (w: number) =>
    shortDate(weeks[w].start) + '–' + shortDate(weeks[w].end);
  const days = Math.round((Date.parse(weeks.at(-1)!.end) - start) / DAY) + 1;
  return {
    weeks,
    days,
    lastWeek: weeks.length - 1,
    dateOf,
    md,
    weekLabel,
    weekOfDay: (off: number) => Math.floor(off / 7),
    weekDays: (w: number) =>
      Math.round(
        (Date.parse(weeks[w].end) - Date.parse(weeks[w].start)) / DAY,
      ) + 1,
    /** 7일보다 짧은 주 */
    partial: (w: number) =>
      Math.round(
        (Date.parse(weeks[w].end) - Date.parse(weeks[w].start)) / DAY,
      ) < 6,
    dayLabel: (off: number) => {
      const d = dateOf(off);
      return `${d.getUTCFullYear()}.${p2(d.getUTCMonth() + 1)}.${p2(d.getUTCDate())}`;
    },
    dayWithWeekday: (off: number) =>
      `${md(off)} (${WEEKDAYS[dateOf(off).getUTCDay()]})`,
    rangeText: (from: number, to: number) =>
      from === to
        ? `${from + 1}주차 (${weekLabel(from)})`
        : `${from + 1}–${to + 1}주차 (${shortDate(weeks[from].start)}–${shortDate(weeks[to].end)})`,
  };
}
export type LearningCalendar = ReturnType<typeof calendarOf>;
