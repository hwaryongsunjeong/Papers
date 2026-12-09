'use client';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { motionOk } from '@/lib/motion/use-enter';
import { demoCriteria, demoCriterionValues } from '../utils/comparison';
import { criterionSector } from '../utils/radialChart';
import { CriterionTooltip, type CriterionHover } from './CriterionTooltip';

export function RadialCriteriaChart({
  model,
  score,
  active,
  tone,
}: {
  model: string;
  score: number | null;
  active: boolean;
  tone: string;
}) {
  const root = useRef<SVGSVGElement>(null),
    center = useRef<SVGGElement>(null),
    number = useRef<SVGTextElement>(null);
  const [hover, setHover] = useState<CriterionHover | null>(null);
  const dismissed = useRef(false),
    id = useId();
  const values = demoCriterionValues(model);
  useLayoutEffect(() => {
    const media = gsap.matchMedia();
    const fills = root.current?.querySelectorAll<SVGPathElement>(
      '[data-criterion-fill]',
    );
    if (!fills || !center.current || !number.current) return;
    const total = demoCriteria.length;
    const finish = () => {
      fills.forEach((path, i) => {
        path.setAttribute(
          'd',
          criterionSector(
            i,
            score === null ? 0 : demoCriterionValues(model)[i],
            total,
          ),
        );
        path.dataset.filled = String(score !== null);
      });
      if (center.current) {
        center.current.style.opacity = score === null ? '0' : '1';
        center.current.style.removeProperty('transform');
      }
      if (number.current)
        number.current.textContent = score === null ? '—' : String(score);
    };
    finish();
    if (score !== null)
      media.add(motionOk, () => {
        const timeline = gsap.timeline();
        gsap.set(center.current, { opacity: 0, y: 10 });
        fills.forEach((path, i) => {
          path.setAttribute('d', criterionSector(i, 0, total));
          path.dataset.filled = 'false';
          const progress = { value: 0 };
          timeline.to(
            progress,
            {
              value: demoCriterionValues(model)[i],
              duration: 0.25,
              ease: 'power2.out',
              onUpdate: () =>
                path.setAttribute(
                  'd',
                  criterionSector(i, progress.value, total),
                ),
              onComplete: () => {
                path.dataset.filled = 'true';
              },
            },
            i * 0.055,
          );
        });
        const revealAt = (total - 1) * 0.055 + 0.25 + 0.08;
        timeline.to(
          center.current,
          { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' },
          revealAt,
        );
        const counter = { value: 0 };
        timeline.to(
          counter,
          {
            value: score,
            duration: 0.65,
            ease: 'power2.out',
            onUpdate: () => {
              if (number.current)
                number.current.textContent = String(Math.round(counter.value));
            },
          },
          revealAt,
        );
        return finish;
      });
    return () => {
      media.revert();
    };
  }, [model, score]);
  useEffect(() => {
    if (!hover) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismissed.current = true;
        setHover(null);
      }
    };
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [hover]);
  return (
    <div className="relative mx-auto w-full max-w-[340px]" data-radial-chart>
      <svg
        ref={root}
        viewBox="0 0 320 320"
        className="block w-full overflow-visible"
        aria-label={`${model} · 24개 평가 항목`}
        role="group"
      >
        <circle cx="160" cy="160" r="47" fill="white" fillOpacity=".65" />
        {demoCriteria.map((criterion, i) => (
          <g
            key={criterion.name}
            role="button"
            tabIndex={0}
            aria-label={`${criterion.name}${score === null ? ' · 평가 대기' : ` · ${values[i]}점`}`}
            aria-describedby={hover?.index === i ? id : undefined}
            className="cursor-pointer outline-none [&:focus-visible_.criterion-track]:stroke-foreground/60"
            onPointerEnter={(event) => {
              dismissed.current = false;
              setHover({ index: i, x: event.clientX, y: event.clientY });
            }}
            onPointerMove={(event) => {
              if (!dismissed.current)
                setHover({ index: i, x: event.clientX, y: event.clientY });
            }}
            onPointerLeave={() => {
              dismissed.current = false;
              setHover(null);
            }}
            onFocus={(event) => {
              dismissed.current = false;
              const rect = event.currentTarget.getBoundingClientRect();
              setHover({ index: i, x: rect.right, y: rect.top });
            }}
            onBlur={() => setHover(null)}
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              setHover({ index: i, x: rect.right, y: rect.top });
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                dismissed.current = false;
                const rect = event.currentTarget.getBoundingClientRect();
                setHover({ index: i, x: rect.right, y: rect.top });
              }
            }}
          >
            <path
              className="criterion-track transition-colors"
              d={criterionSector(i, 100, demoCriteria.length)}
              fill={hover?.index === i ? '#dcdde5' : '#e9e9ef'}
              stroke="transparent"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              data-criterion-fill
              data-filled="false"
              d={criterionSector(
                i,
                score === null ? 0 : values[i],
                demoCriteria.length,
              )}
              fill={tone}
              stroke={tone}
              strokeWidth="1"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          </g>
        ))}
        {score === null && (
          <g pointerEvents="none">
            <text
              x="160"
              y="157"
              textAnchor="middle"
              fontSize="13"
              fontWeight="500"
              fill="#7c7e89"
            >
              {active ? '평가 중' : 'READY'}
            </text>
            <text
              x="160"
              y="178"
              textAnchor="middle"
              fontSize="10"
              fill="#9a9ba5"
            >
              {active ? '항목을 확인하고 있어요' : '비교할 모델을 선택하세요'}
            </text>
          </g>
        )}
        <g
          ref={center}
          data-accuracy-center
          pointerEvents="none"
          opacity={score === null ? 0 : 1}
          aria-label={score === null ? '정확도 대기' : `모의 정확도 ${score}%`}
        >
          <text
            ref={number}
            x="155"
            y="165"
            textAnchor="middle"
            fontSize="40"
            fontWeight="600"
            letterSpacing="-2"
            fill="#202127"
          >
            {score ?? '—'}
          </text>
          <text x="186" y="164" fontSize="12" fill="#8a8b96">
            %
          </text>
          <text
            x="160"
            y="186"
            textAnchor="middle"
            fontSize="11"
            fill="#747682"
          >
            정확도
          </text>
        </g>
      </svg>
      {hover && (
        <CriterionTooltip
          id={id}
          hover={hover}
          value={score === null ? null : values[hover.index]}
          tone={tone}
        />
      )}
    </div>
  );
}
