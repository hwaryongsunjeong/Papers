'use client';
// 시간 흐름 차트: 퀴즈 점수 추이, 학습 활동량.

import {
  activityBuckets,
  chartColors as C,
  type ActivityUnit,
} from '../utils/charts';
import type { ScorePoint } from '../utils/details';
import {
  niceMax,
  num,
  shortDate,
  type LearningCalendar,
} from '../utils/format';
import { Bar, Figure, YGrid, axisText, strong } from './ChartFigure';

/** 날짜(가로) × 점수(세로, 50~100). 선택 기간 밖 점은 회색. brk면 하루 넘게 비면 선을 끊는다 */
export function ScoreChart({
  points,
  avg,
  from,
  to,
  cal,
  label,
  dot = 5,
  brk = false,
}: {
  points: ScorePoint[];
  avg: number;
  from: number;
  to: number;
  cal: LearningCalendar;
  label: string;
  dot?: number;
  brk?: boolean;
}) {
  return (
    <Figure label={label} minHeight={240}>
      {({ width: W, height: H }) => {
        const ml = 40,
          mr = 10,
          mt = 12,
          mb = 30,
          days = cal.days - 1;
        const x = (d: number) => ml + (d / days) * (W - ml - mr);
        const y = (v: number) =>
          mt + (H - mt - mb) * (1 - (Math.max(50, v) - 50) / 50);
        const inside = points.filter((p) => p.in);
        const runs: ScorePoint[][] = [];
        inside.forEach((p, i) => {
          if (!runs.length || (brk && i && p.d - inside[i - 1].d > 1))
            runs.push([]);
          runs.at(-1)!.push(p);
        });
        return (
          <>
            <YGrid
              ticks={[50, 60, 70, 80, 90, 100]}
              y={y}
              left={ml}
              right={W - mr}
              format={String}
            />
            {cal.weeks.map((w, i) =>
              W >= 520 || i % 2 === 0 ? (
                <text
                  key={i}
                  x={x(i * 7)}
                  y={H - 8}
                  textAnchor={i ? 'middle' : 'start'}
                  className={axisText}
                >
                  {shortDate(w.start)}
                </text>
              ) : null,
            )}
            {(from > 0 || to < cal.lastWeek) && (
              <rect
                x={x(from * 7)}
                y={mt}
                width={x(Math.min(days, to * 7 + 7)) - x(from * 7)}
                height={H - mt - mb}
                fill={C.brand}
                opacity={0.05}
              />
            )}
            <line
              x1={ml}
              x2={W - mr}
              y1={y(avg)}
              y2={y(avg)}
              stroke={C.ink}
              strokeDasharray="4 4"
              opacity={0.45}
            />
            <text
              x={W - mr}
              y={y(avg) - 16}
              textAnchor="end"
              style={{ fontSize: 14, fontWeight: 700, fill: C.ink2 }}
            >
              전체 평균 {avg.toFixed(1)}
            </text>
            {runs.map((g, i) =>
              g.length > 1 ? (
                <polyline
                  key={i}
                  points={g
                    .map((p) => x(p.d).toFixed(1) + ',' + y(p.v).toFixed(1))
                    .join(' ')}
                  fill="none"
                  stroke={C.brand}
                  strokeWidth={brk ? 1.75 : 1.5}
                  opacity={brk ? 0.6 : 0.35}
                />
              ) : null,
            )}
            {points.map((p, i) => (
              <circle
                key={i}
                cx={x(p.d)}
                cy={y(p.v)}
                r={dot}
                fill={p.in ? C.brand : C.quiet}
                stroke={C.card}
                strokeWidth={dot < 5 ? 1 : 2}
                data-tip={p.tip}
              />
            ))}
          </>
        );
      }}
    </Figure>
  );
}

/** 학습 활동량: 일별은 영역 선, 주·월별은 막대 */
export function ActivityChart({
  unit,
  values,
  d0,
  cal,
}: {
  unit: ActivityUnit;
  values: number[];
  d0: number;
  cal: LearningCalendar;
}) {
  const bk = activityBuckets(unit, values, d0, cal);
  const peak = Math.max(...bk.map((b) => b.v));
  const unitName = { day: '일별', week: '주별', month: '월별' }[unit];
  return (
    <Figure
      label={`${unitName} 이벤트 건수 추이 · 최대 ${num(peak)}건`}
      minHeight={240}
    >
      {({ width: W, height: H }) => {
        const n = bk.length,
          ml = 46,
          mr = 14,
          mt = 18,
          mb = unit === 'week' && W >= 520 ? 44 : 30;
        const top = niceMax(Math.max(1, peak) / 4) * 4;
        const y = (v: number) => mt + (H - mt - mb) * (1 - v / top);
        const grid = (
          <YGrid
            ticks={[0, 1, 2, 3, 4].map((k) => (top * k) / 4)}
            y={y}
            left={ml}
            right={W - mr}
            format={num}
          />
        );
        if (unit === 'day') {
          const x = (i: number) =>
            ml + (n > 1 ? i / (n - 1) : 0.5) * (W - ml - mr);
          const pts = bk
            .map((b, i) => x(i).toFixed(1) + ',' + y(b.v).toFixed(1))
            .join(' ');
          const step = W < 520 ? 14 : 7;
          return (
            <>
              {grid}
              <polygon
                points={`${x(0)},${y(0)} ${pts} ${x(n - 1)},${y(0)}`}
                fill={C.brand}
                opacity={0.12}
              />
              <polyline
                points={pts}
                fill="none"
                stroke={C.brand}
                strokeWidth={2}
                strokeLinejoin="round"
              />
              {bk.map((b, i) =>
                (d0 + i) % step === 0 || i === 0 ? (
                  <text
                    key={'l' + i}
                    x={x(i)}
                    y={H - 8}
                    textAnchor={i === 0 ? 'start' : 'middle'}
                    className={axisText}
                  >
                    {b.label}
                  </text>
                ) : null,
              )}
              {bk.map((b, i) => (
                <g key={i}>
                  <circle
                    cx={x(i)}
                    cy={y(b.v)}
                    r={3}
                    fill={C.brand}
                    stroke={C.card}
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={x(i)}
                    cy={y(b.v)}
                    r={9}
                    fill="transparent"
                    className="cursor-pointer hover:fill-black/5"
                    data-tip={b.tip}
                  />
                </g>
              ))}
            </>
          );
        }
        const band = (W - ml - mr) / n,
          bw = Math.min(72, band * 0.6);
        return (
          <>
            {grid}
            {bk.map((b, i) => {
              const xc = ml + band * i + band / 2,
                h = Math.max(0, ((H - mt - mb) * b.v) / top),
                fill = b.part
                  ? `color-mix(in oklab, ${C.brand} 45%, ${C.card})`
                  : C.brand;
              return (
                <g key={i}>
                  {h > 0 && (
                    <Bar x={xc - bw / 2} y={y(b.v)} w={bw} h={h} fill={fill} />
                  )}
                  <text
                    x={xc}
                    y={y(b.v) - 6}
                    textAnchor="middle"
                    className={axisText}
                    style={strong}
                  >
                    {num(b.v)}
                  </text>
                  <text
                    x={xc}
                    y={H - mb + 18}
                    textAnchor="middle"
                    className={axisText}
                    style={strong}
                  >
                    {b.label}
                  </text>
                  {b.sub && W >= 520 && (
                    <text
                      x={xc}
                      y={H - mb + 34}
                      textAnchor="middle"
                      className={axisText}
                    >
                      {b.sub}
                    </text>
                  )}
                  <rect
                    x={ml + band * i}
                    y={mt}
                    width={band}
                    height={H - mt - mb}
                    rx={6}
                    fill="transparent"
                    className="cursor-pointer hover:fill-black/5"
                    data-tip={b.tip}
                  />
                </g>
              );
            })}
          </>
        );
      }}
    </Figure>
  );
}
