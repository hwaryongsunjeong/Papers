'use client';
// 주차별 완료율 추이(누적 시작 대비 완료).

import { chartColors as C } from '../utils/charts';

import {
  niceMax,
  num,
  pct,
  shortDate,
  type LearningCalendar,
} from '../utils/format';
import { Figure, YGrid, axisText, strong } from './ChartFigure';

/** 주차별 완료율 선. 일부 날짜만 있는 주는 속이 빈 점 */
export function RateChart({
  pairs,
  done,
  from,
  cal,
}: {
  pairs: number[];
  done: number[];
  from: number;
  cal: LearningCalendar;
}) {
  const rs = pairs.map((p, i) => (p ? done[i] / p : null));
  const peak = Math.max(...rs.map((r) => r ?? 0));
  return (
    <Figure label={`주차별 완료율 추이 · 최고 ${pct(peak, 1)}`} minHeight={240}>
      {({ width: W, height: H }) => {
        const ml = 46,
          mr = 24,
          mt = 26,
          mb = 44,
          n = rs.length;
        const top = (niceMax((Math.max(0.004, peak) * 100) / 4) * 4) / 100;
        const x = (i: number) =>
          ml + (n > 1 ? i / (n - 1) : 0.5) * (W - ml - mr);
        const y = (v: number) => mt + (H - mt - mb) * (1 - v / top);
        const runs: [number, number][][] = [];
        let cur: [number, number][] | null = null;
        rs.forEach((r, i) => {
          if (r == null) return void (cur = null);
          if (!cur) runs.push((cur = []));
          cur.push([x(i), y(r)]);
        });
        return (
          <>
            <YGrid
              ticks={[0, 1, 2, 3, 4].map((k) => (top * k) / 4)}
              y={y}
              left={ml}
              right={W - mr}
              format={(v) => pct(v, top < 0.04 ? 1 : 0)}
            />
            {runs.map((run, i) => (
              <g key={i}>
                {run.length > 1 && (
                  <path
                    d={`M${run[0][0]} ${y(0)} ${run.map((q) => `L${q[0]} ${q[1]}`).join(' ')} L${run.at(-1)![0]} ${y(0)}Z`}
                    fill={C.brand}
                    opacity={0.12}
                  />
                )}
                <path
                  d={run
                    .map((q, k) => `${k ? 'L' : 'M'}${q[0]} ${q[1]}`)
                    .join(' ')}
                  fill="none"
                  stroke={C.brand}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
              </g>
            ))}
            {rs.map((r, i) => {
              const w = from + i,
                part = cal.partial(w);
              return (
                <g key={i}>
                  <text
                    x={x(i)}
                    y={H - mb + 18}
                    textAnchor="middle"
                    className={axisText}
                    style={strong}
                  >
                    {w + 1}주{part ? '*' : ''}
                  </text>
                  {W >= 520 && (
                    <text
                      x={x(i)}
                      y={H - mb + 34}
                      textAnchor="middle"
                      className={axisText}
                    >
                      {shortDate(cal.weeks[w].start)}
                    </text>
                  )}
                  {r != null && (
                    <>
                      <circle
                        cx={x(i)}
                        cy={y(r)}
                        r={4}
                        fill={part ? C.card : C.brand}
                        stroke={C.brand}
                        strokeWidth={2}
                      />
                      {(W >= 520 || i % 2 === 0) && (
                        <text
                          x={x(i)}
                          y={y(r) - 10}
                          textAnchor="middle"
                          className={axisText}
                          style={strong}
                        >
                          {pct(r, 1)}
                        </text>
                      )}
                      <circle
                        cx={x(i)}
                        cy={y(r)}
                        r={13}
                        fill="transparent"
                        className="cursor-pointer hover:fill-black/5"
                        data-tip={`${w + 1}주차 (${cal.weekLabel(w)}) · 처음 기록된 조합 ${num(pairs[i])}개 중 완료 ${num(done[i])}개 · ${pct(r, 1)}${part ? ` · ${cal.weekDays(w)}일치` : ''}`}
                      />
                    </>
                  )}
                </g>
              );
            })}
          </>
        );
      }}
    </Figure>
  );
}
