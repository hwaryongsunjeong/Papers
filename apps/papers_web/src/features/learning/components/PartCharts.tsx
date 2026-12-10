'use client';
// 구성비 차트: 콘텐츠 유형 트리맵, 기기·활동 도넛.

import { chartColors as C, heatColor, treemapLayout } from '../utils/charts';

import { num, pct } from '../utils/format';
import { ChartCard, EmptyNote, Note } from './ChartCard';

/** 강의별 활동 비중(트리맵). 상자 사이 간격 4px·모서리 6px은 캘린더·히트맵과 같다 */
export function TreemapCard({
  rows,
  desc,
  note,
}: {
  rows: { label: string; value: number }[];
  desc: string;
  note: string;
}) {
  const boxes = treemapLayout(rows);
  return (
    <ChartCard id="treemap" span={7} title="강의별 활동 비중" desc={desc}>
      {!boxes.length ? (
        <EmptyNote>이 범위에는 학습 기록이 없어요.</EmptyNote>
      ) : (
        <>
          <div
            role="img"
            aria-label={
              '트랙별 이벤트 비중: ' +
              boxes.map((b) => `${b.label} ${pct(b.share)}`).join(', ')
            }
            className="relative -m-0.5 min-h-[364px] flex-1"
          >
            {boxes.map((b) => (
              <div
                key={b.label}
                data-tip={`${b.label}: ${num(b.value)}건 · 전체의 ${pct(b.share)}`}
                className={`absolute overflow-hidden rounded-[8px] border-2 border-card px-2 py-1.5 text-xs leading-[1.35] ${b.heat > 0.45 ? 'text-white' : 'text-foreground'}`}
                style={{
                  left: `${b.x}%`,
                  top: `${b.y}%`,
                  width: `${b.w}%`,
                  height: `${b.h}%`,
                  background: heatColor((2 + 84 * b.heat) / 78, 78, 8),
                }}
              >
                {b.w * 7 > 60 && b.h * 4 > 38 && (
                  <>
                    {b.label}
                    <b className="block text-[13px] tabular-nums">
                      {pct(b.share)}
                    </b>
                  </>
                )}
              </div>
            ))}
          </div>
          <Note
            text={`상자 면적은 차이가 잘 보이도록 비중을 제곱해 그렸어요. 정확한 비중은 상자 안 숫자와 마우스를 올렸을 때 나오는 값을 보세요. ${note}`}
          />
        </>
      )}
    </ChartCard>
  );
}

/** 강의 완료 현황(도넛) */
export function DonutCard({
  done,
  total,
  desc,
  unit,
  note,
}: {
  done: number;
  total: number;
  desc: string;
  unit: string;
  note: string;
}) {
  const rate = total ? done / total : 0,
    circ = 2 * Math.PI * 80,
    arc = done ? Math.max(2, rate * circ) : 0;
  return (
    <ChartCard id="donut" span={5} title="강의 완료 현황" desc={desc}>
      {!total ? (
        <EmptyNote>이 범위에는 학습 기록이 없어요.</EmptyNote>
      ) : (
        <div className="grid justify-items-center gap-3.5 py-1">
          <svg
            viewBox="0 0 220 220"
            role="img"
            aria-label={`콘텐츠 완료 비율 ${pct(rate, 2)} · 완료 ${num(done)} / 관측 ${num(total)}${unit}`}
            className="h-auto w-full max-w-60"
          >
            <circle
              cx={110}
              cy={110}
              r={80}
              fill="none"
              stroke={C.line}
              strokeWidth={28}
              data-tip={`완료 기록 없음 ${num(total - done)}${unit}`}
            />
            <circle
              cx={110}
              cy={110}
              r={80}
              fill="none"
              stroke={C.brand}
              strokeWidth={28}
              strokeDasharray={`${arc} ${circ}`}
              transform="rotate(-90 110 110)"
              data-tip={`완료 ${num(done)}${unit}`}
            />
            <text
              x={110}
              y={118}
              textAnchor="middle"
              style={{ fontSize: 30, fontWeight: 700, fill: C.ink }}
            >
              {pct(rate, 2)}
            </text>
          </svg>
          <div className="grid justify-items-center gap-1 text-[13px] text-secondary-foreground tabular-nums">
            <span>
              완료 <b className="text-foreground">{num(done)}</b> / 관측{' '}
              <b className="text-foreground">{num(total)}</b>
              {unit}
            </span>
            <span>
              완료 기록 없음{' '}
              <b className="text-foreground">{num(total - done)}</b>
              {unit}
            </span>
          </div>
          <Note text={note} className="text-center" />
        </div>
      )}
    </ChartCard>
  );
}
