'use client';
import { createPortal } from 'react-dom';
import { demoCriteria } from '../utils/comparison';
export type CriterionHover = { index: number; x: number; y: number };
export function CriterionTooltip({
  hover,
  value,
  tone,
  id,
}: {
  hover: CriterionHover;
  value: number | null;
  tone: string;
  id: string;
}) {
  const criterion = demoCriteria[hover.index];
  return createPortal(
    <div
      id={id}
      role="tooltip"
      className="pointer-events-none fixed z-[150] w-[220px] max-w-[calc(100vw-24px)] rounded-xl bg-[#24252b] p-3.5 text-white shadow-xl"
      style={{
        left: Math.max(12, Math.min(hover.x + 16, window.innerWidth - 232)),
        top: Math.max(12, Math.min(hover.y + 16, window.innerHeight - 148)),
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-[12px] font-semibold">{criterion.name}</span>
        <span className="text-[16px] font-semibold tabular-nums">
          {value === null ? '—' : value}
          <small className="ml-1 text-[9px] font-normal text-white/50">
            /100
          </small>
        </span>
      </div>
      <p className="m-0 text-[11px] leading-relaxed text-white/65">
        {criterion.description}
      </p>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full"
          style={{ width: `${value ?? 0}%`, background: tone }}
        />
      </div>
      {value === null && (
        <p className="m-0 mt-2 text-[10px] text-white/45">
          평가를 마치면 점수가 표시돼요.
        </p>
      )}
    </div>,
    document.body,
  );
}
