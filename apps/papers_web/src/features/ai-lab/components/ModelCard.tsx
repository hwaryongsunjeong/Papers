'use client';
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { LockKeyhole, ArrowUpRight, Cpu } from 'lucide-react';
import { Button } from '@/components/ui';
import { demoModels } from '../utils/models';
export function ModelCard({
  index,
  model,
  onChange,
  running,
  active,
  score,
  completed,
  onDetails,
}: {
  index: number;
  model: string;
  onChange: (value: string) => void;
  running: boolean;
  active: boolean;
  score: number | null;
  completed: boolean;
  onDetails: () => void;
}) {
  const card = useRef<HTMLElement>(null);
  const visual = useRef<HTMLDivElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const number = useRef<SVGTextElement>(null);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const timeline = gsap.timeline();
      timeline
        .fromTo(
          visual.current,
          { rotateY: -25, scale: 0.86, opacity: 0.25 },
          {
            rotateY: 0,
            scale: 1,
            opacity: 1,
            duration: 0.65,
            ease: 'back.out(1.6)',
          },
        )
        .fromTo(
          card.current,
          { borderColor: '#a9bfc9' },
          { borderColor: '#e4e6eb', duration: 0.7 },
          0,
        );
    });
    return () => media.revert();
  }, [model]);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      if (active)
        gsap.to(visual.current, {
          y: -6,
          duration: 0.7,
          yoyo: true,
          repeat: -1,
          ease: 'sine.inOut',
        });
      if (running)
        gsap.fromTo(
          card.current,
          { scale: 1 },
          { scale: 0.985, duration: 0.3, ease: 'power2.out' },
        );
      else gsap.to(card.current, { scale: 1, duration: 0.3 });
    });
    return () => media.revert();
  }, [active, running]);
  useLayoutEffect(() => {
    if (score === null || !ring.current || !number.current) return;
    const value = { score: 0 };
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tween = gsap.to(value, {
      score,
      duration: reduce ? 0 : 1.4,
      ease: 'power2.out',
      onUpdate: () => {
        const n = value.score;
        ring.current!.style.strokeDashoffset = String(427.26 * (1 - n / 100));
        ring.current!.style.stroke = `hsl(${n * 1.25} 55% 42%)`;
        number.current!.textContent = String(Math.round(n));
      },
    });
    return () => {
      tween.kill();
    };
  }, [score]);
  return (
    <article
      ref={card}
      data-model-card
      className={`relative flex min-h-[390px] flex-col items-center overflow-hidden rounded-2xl border bg-white p-6 text-center ${active ? 'border-teal-300 shadow-[0_12px_60px_-30px_#0f766e66]' : 'border-border'}`}
    >
      <div className="flex w-full items-center justify-between">
        <span className="text-xs font-semibold tracking-[.2em] text-muted-foreground">
          MODEL {String.fromCharCode(65 + index)}
        </span>
        <span
          className={`rounded-full px-2 py-1 text-[10px] ${active ? 'bg-teal-50 text-teal-700' : 'bg-muted text-muted-foreground'}`}
        >
          {score !== null
            ? '평가 완료'
            : active
              ? '평가 중'
              : running
                ? '순서 대기'
                : '준비'}
        </span>
      </div>
      <div
        ref={visual}
        className="relative my-6 grid size-48 place-items-center"
        style={{ perspective: 700 }}
      >
        {score === null ? (
          <>
            <div className="absolute inset-3 rounded-full border border-slate-100" />
            <div className="absolute inset-7 rotate-45 rounded-[28px] border border-slate-200 bg-gradient-to-br from-slate-50 to-white shadow-[12px_12px_30px_#e9edf2]" />
            <Cpu
              size={44}
              strokeWidth={1}
              className={
                active ? 'relative text-teal-600' : 'relative text-slate-400'
              }
            />
          </>
        ) : (
          <svg
            viewBox="0 0 180 180"
            className="size-48"
            role="img"
            aria-label={`모의 점수 ${score}점`}
          >
            <circle
              cx="90"
              cy="90"
              r="68"
              fill="none"
              stroke="#f0f2f5"
              strokeWidth="8"
            />
            <circle
              ref={ring}
              cx="90"
              cy="90"
              r="68"
              fill="none"
              stroke="#b44"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray="427.26"
              strokeDashoffset="427.26"
              transform="rotate(-90 90 90)"
            />
            <text
              ref={number}
              x="90"
              y="96"
              textAnchor="middle"
              fontSize="43"
              fontWeight="500"
              fill="#252935"
            >
              0
            </text>
            <text
              x="90"
              y="120"
              textAnchor="middle"
              fontSize="10"
              fill="#8b9099"
            >
              DEMO SCORE / 100
            </text>
          </svg>
        )}
      </div>
      <h2 className="text-lg font-semibold">{model.split(' · ')[0]}</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {model.split(' · ')[1]} · 모의 모델
      </p>
      <div className="mt-6 w-full">
        {completed ? (
          <Button variant="outline" className="w-full" onClick={onDetails}>
            자세히 보기 <ArrowUpRight size={15} />
          </Button>
        ) : running ? (
          <Button variant="outline" disabled className="w-full">
            <LockKeyhole size={15} /> 모델 잠김
          </Button>
        ) : (
          <select
            aria-label={`모델 ${String.fromCharCode(65 + index)} 선택`}
            value={model}
            onChange={(e) => onChange(e.target.value)}
            className="h-11 w-full rounded-xl border border-border bg-white px-3 text-sm outline-none focus:ring-2 focus:ring-slate-200"
          >
            {demoModels.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        )}
      </div>
    </article>
  );
}
