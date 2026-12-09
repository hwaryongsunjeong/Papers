'use client';
import { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { motionOk } from '@/lib/motion/use-enter';
function point(value: number, radius: number) {
  const angle = ((135 + (270 * value) / 100) * Math.PI) / 180;
  return {
    x: 120 + Math.cos(angle) * radius,
    y: 100 + Math.sin(angle) * radius,
  };
}
export function ScoreGauge({
  score,
  active,
}: {
  score: number | null;
  active: boolean;
}) {
  const root = useRef<SVGSVGElement>(null),
    number = useRef<SVGTextElement>(null),
    dot = useRef<SVGCircleElement>(null);
  const pending = score === null && active;
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    const ticks =
      root.current?.querySelectorAll<SVGLineElement>('[data-gauge-tick]');
    if (!ticks) return;
    const render = (value: number) => {
      const color = `hsl(${value * 1.25} 56% 40%)`;
      ticks.forEach((tick, i) => {
        tick.style.stroke = (i / 40) * 100 <= value ? color : '#e8e9eb';
        tick.style.opacity = '1';
      });
      if (number.current)
        number.current.textContent = String(Math.round(value));
      const p = point(value, 78);
      dot.current?.setAttribute('cx', String(p.x));
      dot.current?.setAttribute('cy', String(p.y));
      dot.current?.setAttribute('fill', color);
    };
    if (score !== null) {
      render(score);
      media.add(motionOk, () => {
        const value = { score: 0 };
        gsap.to(value, {
          score,
          duration: 1.35,
          ease: 'power3.out',
          onUpdate: () => render(value.score),
        });
      });
    } else {
      ticks.forEach((t) => {
        t.style.stroke = '#e8e9eb';
        t.style.opacity = '1';
      });
      if (number.current) number.current.textContent = pending ? '···' : '—';
      if (pending)
        media.add(motionOk, () => {
          gsap.fromTo(
            ticks,
            { stroke: '#e8e9eb', opacity: 0.4 },
            {
              stroke: '#7a1f2e',
              opacity: 1,
              duration: 0.4,
              stagger: { each: 0.025, repeat: -1, yoyo: true },
              ease: 'sine.inOut',
            },
          );
        });
    }
    return () => {
      media.revert();
      if (score !== null) render(score);
    };
  }, [score, pending]);
  return (
    <svg
      ref={root}
      viewBox="0 0 240 180"
      className="mx-auto block h-[140px] w-full max-w-[250px] overflow-visible"
      role="img"
      aria-label={
        score !== null
          ? `모의 점수 ${score}점`
          : active
            ? '점수 계산 중'
            : '평가 준비'
      }
    >
      {Array.from({ length: 41 }, (_, i) => {
        const a = point((i / 40) * 100, 70),
          b = point((i / 40) * 100, 82);
        return (
          <line
            key={i}
            data-gauge-tick
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="#e8e9eb"
            strokeWidth="4"
            strokeLinecap="round"
          />
        );
      })}
      <circle
        ref={dot}
        r="5"
        cx="65"
        cy="155"
        opacity={score !== null ? 1 : 0}
      />
      <text
        ref={number}
        x="120"
        y="112"
        textAnchor="middle"
        fill="#18181b"
        fontSize="44"
        fontWeight="600"
        letterSpacing="-2"
      >
        {score ?? '—'}
      </text>
      <text x="120" y="136" textAnchor="middle" fill="#8b8b95" fontSize="10">
        {score !== null
          ? 'OUT OF 100'
          : active
            ? 'EVALUATING'
            : 'READY TO COMPARE'}
      </text>
      <text x="56" y="173" textAnchor="middle" fill="#a1a1aa" fontSize="9">
        0
      </text>
      <text x="184" y="173" textAnchor="middle" fill="#a1a1aa" fontSize="9">
        100
      </text>
    </svg>
  );
}
