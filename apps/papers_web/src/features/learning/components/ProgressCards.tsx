'use client';
// 강의·난이도 칸 카드: 강의별 진도율, 난이도별 점수 열지도. 칸을 누르면 그 강의·난이도로 거른다.
import type { CSSProperties, KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';
import { heatColor } from '../utils/charts';
import { LEVEL_KEYS, LEVEL_NAMES, num } from '../utils/format';
import { ChartCard, EmptyNote, HoverTip, Note } from './ChartCard';
import { fill, track } from './BarCharts';

const heatCell = (h: number): CSSProperties => ({ background: heatColor(h) });
const pressable = (onPick: () => void) => ({
  role: 'button' as const,
  tabIndex: 0,
  onClick: onPick,
  onKeyDown: (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onPick();
    }
  },
});

type ProgressRow = {
  label: string;
  started: number;
  done: number;
  progress: number;
  levels: { started: number; done: number }[];
};
/** 강의별 진도율: 평균 최고 진도 막대 + 난이도별 완료/시작 칸(누르면 그 강의·난이도로 필터) */
export function TrackProgressCard({
  rows,
  desc,
  onPick,
}: {
  rows: ProgressRow[];
  desc: string;
  onPick: (track: string, level: (typeof LEVEL_KEYS)[number]) => void;
}) {
  return (
    <ChartCard id="progress" span={8} title="강의별 진도율" desc={desc}>
      {!rows.length ? (
        <EmptyNote>이 범위에 학습한 콘텐츠가 없어요.</EmptyNote>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-auto border-separate border-spacing-x-3 border-spacing-y-1.5 tabular-nums">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="font-medium">강의</th>
                  <th className="text-left font-medium">
                    평균 진도 · 완료/시작
                  </th>
                  {LEVEL_NAMES.map((l) => (
                    <th key={l} className="font-medium">
                      {l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label}>
                    <th className="text-right text-[13px] font-medium whitespace-nowrap">
                      {r.label}
                    </th>
                    <td>
                      <HoverTip
                        tip={`${r.label}: 시작 ${r.started}개 · 완료 ${r.done}개 · 평균 최고 진도 ${r.progress.toFixed(0)}%`}
                      >
                        <div className="grid grid-cols-[minmax(120px,320px)_auto] items-center gap-3">
                          <span className={track}>
                            <i
                              className={fill}
                              style={{ width: `${r.progress}%` }}
                            />
                          </span>
                          <b className="text-[13px] font-semibold whitespace-nowrap">
                            {r.progress.toFixed(0)}% · {r.done}/{r.started}
                          </b>
                        </div>
                      </HoverTip>
                    </td>
                    {r.levels.map((c, d) => (
                      <td key={d}>
                        {c.started ? (
                          <HoverTip
                            tip={`${r.label} · ${LEVEL_NAMES[d]}: ${c.started}개 중 ${c.done}개 완료 · 누르면 필터`}
                          >
                            <span
                              {...pressable(() =>
                                onPick(r.label, LEVEL_KEYS[d]),
                              )}
                              className={cn(
                                'block min-w-[72px] cursor-pointer rounded-md px-1 py-2 text-center text-xs font-semibold',
                                c.done / c.started > 0.55 && 'text-white',
                              )}
                              style={heatCell(c.done / c.started)}
                            >
                              {c.done}/{c.started}
                            </span>
                          </HoverTip>
                        ) : (
                          <span className="block min-w-[72px] rounded-md bg-muted px-1 py-2 text-center text-xs text-muted-foreground">
                            –
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Note text="막대는 강의별 평균 최고 진도(%)이고 그 옆 숫자는 완료/시작 콘텐츠 수예요. 난이도 칸도 완료/시작이고 진할수록 완료율이 높아요. 칸을 누르면 그 강의·난이도로 필터가 걸려요." />
        </>
      )}
    </ChartCard>
  );
}

/**
 * 강의·난이도별 평균 퀴즈 점수 히트맵(55~100점 눈금).
 * HTML 유지(ADR-20261212 예외, 2026-12-15 사용자 결정):
 * Recharts에 열지도 형태가 없고 칸을 눌러 필터를 건다. 나중에 Recharts로 바꿀 후보다.
 */
export function ScoreHeatCard({
  tracks,
  grid,
  desc,
  note,
}: {
  tracks: readonly string[];
  grid: { value: number | null; count: number }[][];
  desc: string;
  note: string;
}) {
  const vals = grid.flat().flatMap((c) => (c.value == null ? [] : [c.value]));
  return (
    <ChartCard id="heat" span={4} title="강의·난이도별 성취도" desc={desc}>
      {!vals.length ? (
        <EmptyNote>이 범위에는 퀴즈 기록이 없어요.</EmptyNote>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-auto border-separate border-spacing-1 tabular-nums">
              <thead>
                <tr>
                  <th />
                  {LEVEL_NAMES.map((l) => (
                    <th
                      key={l}
                      className="pb-1 text-center text-xs font-medium text-muted-foreground"
                    >
                      {l}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tracks.map((t, i) => (
                  <tr key={t}>
                    <th className="w-[1%] pr-2 text-right text-[13px] font-medium whitespace-nowrap">
                      {t}
                    </th>
                    {grid[i].map((c, d) => {
                      const h =
                        c.value == null ? 0 : Math.max(0, (c.value - 55) / 45);
                      return (
                        <td key={d}>
                          {c.value == null ? (
                            <span className="block min-w-11 rounded-md bg-muted px-1 py-1.5 text-center text-xs font-semibold text-muted-foreground">
                              –
                            </span>
                          ) : (
                            <HoverTip
                              tip={`${t} · ${LEVEL_NAMES[d]}: 평균 ${c.value.toFixed(1)}점 · 퀴즈 ${num(c.count)}회`}
                            >
                              <span
                                className={cn(
                                  'block min-w-11 rounded-md px-1 py-1.5 text-center text-xs font-semibold',
                                  h > 0.55 && 'text-white',
                                )}
                                style={heatCell(h)}
                              >
                                {c.value.toFixed(1)}
                              </span>
                            </HoverTip>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Note
            text={`색은 55~100점 눈금이에요. 칸 사이 차이는 ${(Math.max(...vals) - Math.min(...vals)).toFixed(1)}점이에요. ${note}`}
          />
        </>
      )}
    </ChartCard>
  );
}
