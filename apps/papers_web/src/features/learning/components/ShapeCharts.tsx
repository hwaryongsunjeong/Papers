'use client';
// 관계·모양 카드: 산점도(활동량×점수), 레이더(학습 습관).
import type { ReactNode } from 'react';
import { chartColors as C } from '../utils/charts';
import type { ScatterPoint } from '../utils/details';
import { niceMax, num, pearson } from '../utils/format';
import { ChartCard, EmptyNote, InfoIcon, Note, type Span } from './ChartCard';
import { Figure } from './ChartFigure';

const axisText = 'fill-muted-foreground text-xs tabular-nums';

/** 학습량과 성취도: ⓘ 아이콘 바로 옆에 "상관계수 r = … · {단위} N{세는 말}" */
export function ScatterCard({
  span,
  desc,
  note,
  points,
  xLabel,
  unit,
  counter = '개',
  label,
  dot,
  opacity,
  hover = true,
  loading,
}: {
  span: Span;
  desc: string;
  note: string;
  points: ScatterPoint[] | null;
  xLabel: string;
  unit: string;
  /** 개수 뒤에 붙는 말(학습자는 '명') */
  counter?: string;
  label: string;
  dot: number;
  opacity: number;
  hover?: boolean;
  loading?: ReactNode;
}) {
  const r = points ? pearson(points) : null;
  const stat = points?.length ? (
    <span className="text-[13px] text-secondary-foreground">
      상관계수 r ={' '}
      <b className="tabular-nums">{r == null ? '산출 불가' : r.toFixed(3)}</b> ·{' '}
      {unit} <b className="tabular-nums">{num(points.length)}</b>
      {counter}
    </span>
  ) : null;
  return (
    <ChartCard id="scatter" span={span} title="학습량과 성취도" desc={desc}>
      {!points ? (
        loading
      ) : !points.length ? (
        <EmptyNote>이 범위에는 점으로 그릴 기록이 없어요.</EmptyNote>
      ) : (
        <Figure label={label} minHeight={280}>
          {({ width: W, height: H }) => {
            const ml = 40,
              mr = 12,
              mt = 10,
              mb = 34;
            const xmax = niceMax(Math.max(1, ...points.map((p) => p.x)));
            const x = (v: number) => ml + (v / xmax) * (W - ml - mr);
            const y = (v: number) =>
              mt + (H - mt - mb) * (1 - (Math.max(50, v) - 50) / 50);
            return (
              <>
                {[50, 60, 70, 80, 90, 100].map((v) => (
                  <g key={v}>
                    <line
                      x1={ml}
                      x2={W - mr}
                      y1={y(v)}
                      y2={y(v)}
                      stroke={C.line}
                    />
                    <text
                      x={ml - 8}
                      y={y(v) + 4}
                      textAnchor="end"
                      className={axisText}
                    >
                      {v}
                    </text>
                  </g>
                ))}
                {[0, 1, 2, 3, 4].map((k) => (
                  <text
                    key={k}
                    x={x((xmax * k) / 4)}
                    y={H - mb + 16}
                    textAnchor="middle"
                    className={axisText}
                  >
                    {num((xmax * k) / 4)}
                  </text>
                ))}
                <text
                  x={(ml + W - mr) / 2}
                  y={H - 4}
                  textAnchor="middle"
                  className={axisText}
                >
                  {xLabel}
                </text>
                {points.map((p, i) => (
                  <circle
                    key={i}
                    cx={x(p.x)}
                    cy={y(p.y)}
                    r={dot}
                    fill={C.brand}
                    fillOpacity={opacity}
                    stroke={C.card}
                    strokeWidth={dot > 3 ? 2 : 0.5}
                    data-tip={hover ? p.tip : undefined}
                  />
                ))}
              </>
            );
          }}
        </Figure>
      )}
      <p className="text-[13px] text-muted-foreground">
        <InfoIcon tip={note} />
        {stat}
      </p>
    </ChartCard>
  );
}

/** 강의별 성취도(레이더): 트랙별 평균 퀴즈 점수 */
export function RadarCard({
  rows,
  desc,
  note,
}: {
  rows: { label: string; value: number | null; count: number }[];
  desc: string;
  note: string;
}) {
  const ok = rows.filter(
    (r): r is { label: string; value: number; count: number } =>
      r.value != null,
  );
  if (!ok.length)
    return (
      <ChartCard id="radar" span={5} title="강의별 성취도" desc={desc}>
        <EmptyNote>이 범위에는 퀴즈 기록이 없어요.</EmptyNote>
      </ChartCard>
    );
  const N = rows.length,
    cx = 250,
    cy = 200,
    R = 150;
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / N;
  const pt = (i: number, v: number) => [
    cx + (Math.cos(ang(i)) * R * v) / 100,
    cy + (Math.sin(ang(i)) * R * v) / 100,
  ];
  const have = rows.flatMap((r, i) =>
    r.value == null ? [] : [{ r, p: pt(i, r.value) }],
  );
  const lo = Math.min(...ok.map((r) => r.value)),
    hi = Math.max(...ok.map((r) => r.value));
  return (
    <ChartCard id="radar" span={5} title="강의별 성취도" desc={desc}>
      <svg
        viewBox="0 0 500 400"
        role="img"
        aria-label={
          '트랙별 평균 퀴즈 점수 (' +
          ok.map((r) => `${r.label} ${r.value.toFixed(1)}`).join(', ') +
          ')'
        }
        className="mx-auto block w-full max-w-[500px]"
      >
        {[25, 50, 75, 100].map((v) => (
          <g key={v}>
            <polygon
              points={rows.map((_, i) => pt(i, v).join(',')).join(' ')}
              fill="none"
              stroke={C.line}
            />
            <text x={cx + 4} y={cy - (R * v) / 100 - 2} className={axisText}>
              {v}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const [x, y] = pt(i, 100),
            c = Math.cos(ang(i));
          return (
            <g key={r.label}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke={C.line} />
              <text
                x={cx + c * (R + 26)}
                y={cy + Math.sin(ang(i)) * (R + 26) + 4}
                textAnchor={
                  Math.abs(c) < 0.2 ? 'middle' : c > 0 ? 'start' : 'end'
                }
                className={axisText}
              >
                {r.label}
              </text>
            </g>
          );
        })}
        {have.length > 2 && (
          <polygon
            points={have.map((h) => h.p.join(',')).join(' ')}
            fill={C.brand}
            fillOpacity={0.16}
            stroke={C.brand}
            strokeWidth={1.75}
            strokeLinejoin="round"
          />
        )}
        {have.map(({ r, p }) => (
          <circle
            key={r.label}
            cx={p[0]}
            cy={p[1]}
            r={6}
            fill={C.brand}
            stroke={C.card}
            strokeWidth={2}
            data-tip={`${r.label}: 평균 ${r.value!.toFixed(1)}점 · 퀴즈 ${num(r.count)}회`}
          />
        ))}
      </svg>
      <Note
        text={`0~100점 눈금이에요. 트랙별 평균은 ${lo.toFixed(1)}~${hi.toFixed(1)}점이에요. ${note}`}
      />
    </ChartCard>
  );
}
