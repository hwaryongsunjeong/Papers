'use client';
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { motionOk } from '@/lib/motion/use-enter';
import { demoMetrics, radarVertices } from '../utils/metrics';
import type { LabMetric } from '../hooks/useLabExperiment';
export function ModelEvaluation({
  model,
  metricsOverride,
  score,
  tone,
  active,
}: {
  model: string;
  metricsOverride?: LabMetric[] | null;
  score: number | null;
  tone: string;
  active: boolean;
}) {
  const root = useRef<HTMLDivElement>(null),
    polygon = useRef<SVGPolygonElement>(null),
    center = useRef<SVGGElement>(null),
    counter = useRef<SVGTextElement>(null);
  const metrics = metricsOverride ?? demoMetrics(model);
  const metricsKey = metrics
    .map((m) => `${m.name}:${m.value ?? 'null'}:${m.normalized}`)
    .join('|');
  useLayoutEffect(() => {
    if (score === null) return;
    const bars = Array.from(
        root.current?.querySelectorAll('[data-metric-bar]') ?? [],
      ),
      values = metricsKey
        .split('|')
        .map((entry) => Number(entry.split(':')[2]) || 0);
    const finish = () => {
      polygon.current?.setAttribute('points', radarVertices(values));
      bars.forEach((e) => ((e as HTMLElement).style.transform = 'scaleX(1)'));
      if (center.current) center.current.style.opacity = '1';
      if (counter.current) counter.current.textContent = String(score);
    };
    const media = gsap.matchMedia();
    media.add(
      { motion: motionOk, reduce: '(prefers-reduced-motion: reduce)' },
      (context) => {
        if (context.conditions?.reduce) {
          finish();
          return;
        }
        const state = { progress: 0, value: 0 };
        const timeline = gsap.timeline();
        gsap.set(bars, { scaleX: 0, transformOrigin: 'left' });
        gsap.set(center.current, { opacity: 0, y: 8 });
        timeline
          .to(state, {
            progress: 1,
            duration: 0.7,
            ease: 'power2.out',
            onUpdate: () =>
              polygon.current?.setAttribute(
                'points',
                radarVertices(values, state.progress),
              ),
          })
          .to(center.current, { opacity: 1, y: 0, duration: 0.35 }, 0.55)
          .to(
            state,
            {
              value: score,
              duration: 0.6,
              onUpdate: () => {
                if (counter.current)
                  counter.current.textContent = String(Math.round(state.value));
              },
            },
            0.55,
          )
          .to(
            bars,
            { scaleX: 1, duration: 0.4, stagger: 0.16, ease: 'power2.out' },
            0.8,
          );
        return () => timeline.kill();
      },
    );
    return () => media.revert();
  }, [model, score, metricsKey]);
  return (
    <div
      ref={root}
      data-model-evaluation
      className="flex min-h-0 flex-1 flex-col justify-center @min-[560px]/model:flex-row @min-[560px]/model:items-center @min-[560px]/model:gap-6"
    >
      <svg
        viewBox="-20 0 340 300"
        className="mx-auto my-2 block h-[clamp(224px,calc(100dvh-520px),380px)] w-full max-w-[360px] shrink-0 overflow-visible"
        role="img"
        aria-label={`${model} 6개 항목 평가 차트${score === null ? ' 결과 대기' : ` 종합 점수 ${score}점`}`}
      >
        {[20, 40, 60, 80, 100].map((n) => (
          <polygon
            key={n}
            points={radarVertices(Array(6).fill(n))}
            fill="none"
            stroke="currentColor"
            className="text-foreground/10"
            strokeDasharray={n === 100 ? undefined : '3 4'}
          />
        ))}
        {metrics.map((m, i) => {
          const angle = -Math.PI / 2 + (i * Math.PI) / 3;
          return (
            <g key={m.name}>
              <line
                x1="150"
                y1="150"
                x2={150 + Math.cos(angle) * 94}
                y2={150 + Math.sin(angle) * 94}
                stroke="currentColor"
                className="text-foreground/10"
              />
              <text
                x={150 + Math.cos(angle) * 119}
                y={150 + Math.sin(angle) * 119}
                dominantBaseline="middle"
                textAnchor="middle"
                className="fill-muted-foreground text-[12px]"
              >
                {m.name}
              </text>
            </g>
          );
        })}
        {score !== null && (
          <polygon
            ref={polygon}
            data-radar-result
            points={radarVertices(
              metrics.map((m) => m.normalized),
              0,
            )}
            fill={tone}
            fillOpacity=".17"
            stroke={tone}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        )}
        {score !== null ? (
          <g ref={center} style={{ opacity: 0 }}>
            <title>
              종합 점수 (기본 정확도 30% · 복합 정확도 30% · 설명 품질 20% ·
              보안·안전성 20%)
            </title>
            <rect
              x="119"
              y="130"
              width="62"
              height="40"
              rx="10"
              fill="white"
              fillOpacity=".6"
            />
            <text
              ref={counter}
              x="150"
              y="150"
              dy=".35em"
              textAnchor="middle"
              className="fill-foreground text-3xl font-bold tabular-nums"
            >
              0
            </text>
          </g>
        ) : (
          <text
            x="150"
            y="154"
            textAnchor="middle"
            className="fill-muted-foreground text-sm font-semibold"
          >
            {active ? '평가 중' : 'LOCK'}
          </text>
        )}
      </svg>
      <dl className="m-0 grid min-w-0 grid-cols-1 content-start gap-x-5 gap-y-3 py-3 pb-5 @min-[310px]/model:grid-cols-2 @min-[560px]/model:flex-1">
        {metrics.map((m) => (
          <div key={m.name} className="space-y-1.5">
            <div className="flex items-baseline gap-2 text-xs">
              <dt title={m.description} className="flex-1 font-medium">
                {m.name}
              </dt>
              <dd className="m-0 shrink-0 font-semibold tabular-nums">
                {score === null
                  ? '—'
                  : m.value === null
                    ? 'N/A'
                    : m.value.toLocaleString('ko-KR')}
                {m.value !== null && (
                  <span className="ml-1 font-normal text-muted-foreground">
                    {m.unit}
                  </span>
                )}
              </dd>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/80">
              <div
                data-metric-bar
                className="h-full rounded-full"
                style={{
                  width: `${m.normalized}%`,
                  background: tone,
                  transform: 'scaleX(0)',
                  transformOrigin: 'left',
                }}
              />
            </div>
          </div>
        ))}
      </dl>
    </div>
  );
}
