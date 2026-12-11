'use client';
// 차트 공통 바탕: 실제 픽셀 폭에 맞춰 그리는 SVG 틀, 눈금선, 막대, 축 글자 스타일.
import type { ReactNode } from 'react';
import { useElementSize } from '../hooks/useElementSize';
import { chartColors as C } from '../utils/charts';

export const axisText = 'fill-muted-foreground text-xs tabular-nums';
export const strong = { fill: C.ink2, fontWeight: 600 } as const;

/** 차트 영역. 크기를 재기 전에는 비워 둔다. */
export function Figure({
  label,
  minHeight,
  children,
}: {
  label: string;
  minHeight: number;
  children: (size: { width: number; height: number }) => ReactNode;
}) {
  const [ref, size] = useElementSize<HTMLDivElement>();
  return (
    <div ref={ref} className="relative flex-1" style={{ minHeight }}>
      {size.width > 0 && (
        <svg
          role="img"
          aria-label={label}
          className="absolute inset-0 size-full overflow-visible"
        >
          {children(size)}
        </svg>
      )}
    </div>
  );
}

export function YGrid({
  ticks,
  y,
  left,
  right,
  format,
}: {
  ticks: number[];
  y: (v: number) => number;
  left: number;
  right: number;
  format: (v: number) => string;
}) {
  return ticks.map((v) => (
    <g key={v}>
      <line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke={C.line} />
      <text x={left - 8} y={y(v) + 4} textAnchor="end" className={axisText}>
        {format(v)}
      </text>
    </g>
  ));
}

/** 위쪽만 둥근 막대 */
export function Bar({
  x,
  y,
  w,
  h,
  fill,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
}) {
  return (
    <>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={Math.min(4, h / 2)}
        fill={fill}
      />
      <rect
        x={x}
        y={y + h - Math.min(h, 3)}
        width={w}
        height={Math.min(h, 3)}
        fill={fill}
      />
    </>
  );
}
