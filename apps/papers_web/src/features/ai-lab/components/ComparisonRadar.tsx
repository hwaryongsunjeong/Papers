'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { gsap } from 'gsap';
import { motionOk } from '@/lib/motion/use-enter';
import {
  demoAxes,
  demoProfile,
  modelTones,
  radarPoint,
  radarPoints,
} from '../utils/comparison';

function RadarSeries({
  model,
  index,
  visible,
  axis,
}: {
  model: string;
  index: number;
  visible: boolean;
  axis: number;
}) {
  const polygon = useRef<SVGPolygonElement>(null);
  const values = demoProfile(model),
    points = radarPoints(values),
    color = modelTones[index];
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    if (visible)
      media.add(motionOk, () => {
        gsap.fromTo(
          polygon.current,
          { attr: { points: radarPoints([0, 0, 0, 0, 0, 0]) }, opacity: 0 },
          { attr: { points }, opacity: 1, duration: 1.2, ease: 'power3.out' },
        );
      });
    return () => media.revert();
  }, [points, visible]);
  if (!visible) return null;
  const selected = radarPoint(axis, values[axis]);
  return (
    <g>
      <polygon
        ref={polygon}
        points={points}
        fill={color}
        fillOpacity=".09"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {values.map((v, i) => {
        const p = radarPoint(i, v);
        return (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r="2.2"
            fill="white"
            stroke={color}
            strokeWidth="1.5"
          />
        );
      })}
      <circle
        cx={selected.x}
        cy={selected.y}
        r="5"
        fill="white"
        stroke={color}
        strokeWidth="2"
      />
    </g>
  );
}
export function ComparisonRadar({
  models,
  scores,
}: {
  models: string[];
  scores: (number | null)[];
}) {
  const [hidden, setHidden] = useState<number[]>([]),
    [axis, setAxis] = useState(0);
  const count = scores.filter((s) => s !== null).length;
  return (
    <section
      className="mx-auto w-full max-w-[1040px] min-w-0 py-2"
      aria-label="모델별 스파이더 차트"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 className="m-0 text-[15px] font-semibold">모델별 성능 비교</h2>
          <span className="text-[10px] text-muted-foreground">
            6개 항목을 나란히 확인하세요
          </span>
        </div>
        <div className="flex flex-wrap gap-3">
          {models.map((m, i) => (
            <button
              key={i}
              type="button"
              aria-label={`${String.fromCharCode(65 + i)} 모델 차트 표시`}
              aria-pressed={!hidden.includes(i)}
              onClick={() =>
                setHidden((current) =>
                  current.includes(i)
                    ? current.filter((n) => n !== i)
                    : [...current, i],
                )
              }
              className={`flex items-center gap-1.5 border-0 bg-transparent p-0 text-[10px] ${hidden.includes(i) ? 'opacity-35' : 'opacity-100'}`}
            >
              <span
                className="size-1.5 rounded-full"
                style={{ background: modelTones[i] }}
              />
              {String.fromCharCode(65 + i)} · {m.split(' · ')[0]}
            </button>
          ))}
        </div>
      </header>
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(280px,1fr)]">
        <div className="relative min-w-0">
          <svg
            viewBox="0 0 340 246"
            className="mx-auto block h-[285px] w-full max-w-[440px]"
            role="img"
            aria-label={`6가지 예시 지표의 모델 비교, ${count}개 모델 평가 완료. 상세 수치는 오른쪽 지표 선택에서 확인하세요.`}
          >
            {[20, 40, 60, 80, 100].map((n) => (
              <polygon
                key={n}
                points={radarPoints(Array(6).fill(n))}
                fill="none"
                stroke="#dedfe4"
                strokeDasharray={n === 100 ? undefined : '3 4'}
                strokeWidth=".8"
              />
            ))}
            {demoAxes.map((name, i) => {
              const outer = radarPoint(i, 100),
                label = radarPoint(i, 132);
              return (
                <g key={name}>
                  <line
                    x1="170"
                    y1="123"
                    x2={outer.x}
                    y2={outer.y}
                    stroke="#e5e6ea"
                    strokeWidth=".7"
                  />
                  <text
                    x={label.x}
                    y={label.y + 3}
                    textAnchor="middle"
                    fontSize="10"
                    fill={axis === i ? '#18181b' : '#8b8b95'}
                    fontWeight={axis === i ? '600' : '400'}
                  >
                    {name}
                  </text>
                </g>
              );
            })}
            {models.map((model, i) =>
              scores[i] !== null ? (
                <RadarSeries
                  key={i}
                  model={model}
                  index={i}
                  visible={!hidden.includes(i)}
                  axis={axis}
                />
              ) : null,
            )}
          </svg>
          {!count && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className="flex flex-col items-center gap-2 rounded-xl bg-white/90 px-5 py-4 text-[11px] font-medium tracking-[.16em] text-muted-foreground">
                <LockKeyhole size={20} strokeWidth={1.5} />
                LOCK
              </span>
            </div>
          )}
        </div>
        <div className="min-w-0 py-4">
          <div
            className="mb-5 grid grid-cols-3 gap-1.5"
            aria-label="비교 지표 선택"
          >
            {demoAxes.map((label, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={axis === i}
                onClick={() => setAxis(i)}
                className={`rounded-md border-0 px-2 py-2 text-[11px] ${axis === i ? 'bg-foreground text-white' : 'bg-muted/70 text-muted-foreground'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="space-y-5">
            {models.map((model, i) => {
              const value =
                scores[i] === null ? null : demoProfile(model)[axis];
              return (
                <div
                  key={i}
                  className="grid grid-cols-[1fr_65px] items-center gap-x-3 gap-y-2"
                >
                  <span className="flex min-w-0 items-center gap-2 text-[12px]">
                    <span
                      className="size-1.5 shrink-0 rounded-full"
                      style={{ background: modelTones[i] }}
                    />
                    {String.fromCharCode(65 + i)} · {model.split(' · ')[0]}
                  </span>
                  <span className="text-right text-[20px] font-semibold tabular-nums">
                    {value ?? '—'}
                    <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                      /100
                    </span>
                  </span>
                  <div className="col-span-2 h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none"
                      style={{
                        width: `${value ?? 0}%`,
                        background: modelTones[i],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
