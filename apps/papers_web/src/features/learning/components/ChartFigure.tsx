'use client';
// 학습 로그 차트 공통 바탕(shadcn chart + Recharts, ADR-20261212): 축 글자, 색, 툴팁 내용.
import { TipBox, tipData, type TipProps } from '@/components/common/ChartTip';
import type { Tip } from '../utils/chartData';

/** 축 글자 */
export const tick = { fontSize: 12, fill: 'var(--pb-text-muted)' } as const;
/** 값·주차처럼 눈에 띄어야 하는 글자 */
export const strongTick = {
  fontSize: 12,
  fill: 'var(--pb-text-secondary)',
  fontWeight: 600,
} as const;

/** 차트 색(디자인 토큰). brand = --chart-1 = --pb-brand */
export const C = {
  brand: 'var(--chart-1)',
  quiet: 'var(--pb-neutral)',
  line: 'var(--pb-border)',
  soft: 'var(--pb-surface-muted)',
  card: 'var(--pb-surface)',
  ink: 'var(--pb-text-primary)',
  ink2: 'var(--pb-text-secondary)',
} as const;

/** 행의 tip을 공용 TipBox로 그린다. <ChartTooltip content={tipContent} /> */
export function tipContent(props: TipProps<{ tip?: Tip | null }>) {
  const tip = tipData(props)?.tip;
  return tip ? <TipBox title={tip.title} rows={tip.rows} /> : null;
}

/** 카드 안 남은 높이를 채우는 차트 틀(최소 높이는 style로 준다) */
export const chartBox = 'aspect-auto w-full flex-1';

/** 가로 막대의 값 글자를 차트 오른쪽 끝에 맞춰 한 줄로 세운다. <LabelList content={rightLabel(texts)} /> */
export const rightLabel = (texts: readonly string[]) =>
  function RightLabel(props: unknown) {
    const {
      y = 0,
      height = 0,
      index = 0,
    } = props as { y?: number; height?: number; index?: number };
    return (
      <text
        x="100%"
        dx={-2}
        y={Number(y) + Number(height) / 2}
        dy={4}
        textAnchor="end"
        style={{ ...strongTick, fontSize: 13, fill: C.ink }}
      >
        {texts[index]}
      </text>
    );
  };

/**
 * 가로 막대 차트 틀: 한 행 33px(글자 한 줄 21px + 행 사이 12px, 진도 막대 카드와 같다).
 * 맨 위·아래 행의 바깥 6px은 -my-1.5로 당겨 카드 여백을 그대로 둔다.
 */
export const barRowsBox = 'aspect-auto -my-1.5 w-full';
export const barRowsHeight = (rows: number) => rows * 33;

/** 가로 막대의 항목 이름을 차트 왼쪽 끝에 맞춘다. <YAxis tick={leftLabel} /> */
export function leftLabel(props: unknown) {
  const { y = 0, payload } = props as {
    y?: number;
    payload?: { value?: string };
  };
  return (
    <text
      x={0}
      y={y}
      dy="0.355em"
      textAnchor="start"
      style={{ ...tick, fontSize: 13, fill: C.ink }}
    >
      {payload?.value}
    </text>
  );
}
