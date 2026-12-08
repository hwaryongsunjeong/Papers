'use client';
import { LockKeyhole, ArrowUpRight, Check } from 'lucide-react';
import { Button, FormSelect } from '@/components/ui';
import { demoModels } from '../utils/models';
import { modelTones } from '../utils/comparison';
import { useModelCardMotion } from '../hooks/useModelCardMotion';
import { ScoreGauge } from './ScoreGauge';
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
  const { card, lock } = useModelCardMotion({
    model,
    index,
    running,
    active,
    score,
  });
  const letter = String.fromCharCode(65 + index),
    tone = modelTones[index];
  return (
    <article
      ref={card}
      data-model-card
      className={`relative min-w-0 overflow-hidden rounded-xl border bg-white p-4 transition-colors ${active ? 'border-primary/40' : 'border-border/80'}`}
    >
      <span
        className="absolute inset-x-0 top-0 h-0.5"
        style={{ background: tone }}
      />
      <header className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span
            className="grid size-6 place-items-center rounded-md text-[11px] font-semibold"
            style={{ color: tone, background: tone + '16' }}
          >
            {letter}
          </span>
          <span className="text-[11px] text-muted-foreground">후보 모델</span>
        </span>
        <span
          ref={lock}
          className="flex items-center gap-1 text-[10px] text-muted-foreground"
        >
          {score !== null ? (
            <Check size={12} />
          ) : running ? (
            <LockKeyhole size={12} />
          ) : (
            <span className="size-1.5 rounded-full bg-border" />
          )}
          {score !== null
            ? '평가 완료'
            : active
              ? '평가 중'
              : running
                ? '대기 · 잠김'
                : '선택 완료'}
        </span>
      </header>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <h2 className="m-0 truncate text-[19px] font-semibold tracking-tight">
          {model.split(' · ')[0]}
        </h2>
        <span className="truncate text-[10px] text-muted-foreground">
          {model.split(' · ')[1]}
        </span>
      </div>
      <ScoreGauge score={score} active={active} />
      {completed ? (
        <Button
          variant="outline"
          className="h-8 w-full rounded-lg text-[11px] shadow-none"
          onClick={onDetails}
        >
          자세히 보기 <ArrowUpRight size={13} />
        </Button>
      ) : running ? (
        <Button
          variant="outline"
          disabled
          className="h-8 w-full rounded-lg bg-muted/50 text-[11px] shadow-none"
        >
          <LockKeyhole size={13} /> 모델 변경 잠김
        </Button>
      ) : (
        <FormSelect
          aria-label={`모델 ${letter} 선택`}
          value={model}
          onValueChange={onChange}
          className="h-8 min-h-8 text-[11px]"
        >
          {demoModels.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </FormSelect>
      )}
    </article>
  );
}
