'use client';
import { pageLayouts } from '@/components/common/pageLayouts';
import { LockKeyhole, ArrowUpRight, Check, Cpu } from 'lucide-react';
import { Button, FormSelect } from '@/components/ui';
import { demoModels } from '../utils/models';
import { modelTones } from '../utils/comparison';
import { useModelCardMotion } from '../hooks/useModelCardMotion';
import type { LabMetric } from '../hooks/useLabExperiment';
import { ModelEvaluation } from './ModelEvaluation';
export function ModelCard({
  index,
  model,
  availableModels,
  metrics,
  onChange,
  running,
  active,
  score,
  completed,
  cancelled = false,
  onDetails,
}: {
  index: number;
  model: string;
  availableModels?: string[];
  metrics?: LabMetric[] | null;
  onChange: (value: string) => void;
  running: boolean;
  active: boolean;
  score: number | null;
  completed: boolean;
  cancelled?: boolean;
  onDetails: () => void;
}) {
  const name = useModelCardMotion(model);
  const modelOptions = availableModels ?? demoModels;
  const letter = String.fromCharCode(65 + index),
    tone = modelTones[index];
  const evaluated = score !== null && !active;
  return (
    <article
      data-model-card
      className={pageLayouts.modelCard}
      style={{ background: ['#f0f4f7', '#f3f0f6', '#eff5f2'][index] }}
    >
      <header className="flex items-center justify-between gap-3">
        <span
          className="text-xs font-semibold tracking-[.12em]"
          style={{ color: tone }}
        >
          MODEL {letter}
        </span>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          {evaluated ? (
            <Check size={12} />
          ) : running ? (
            <LockKeyhole size={12} />
          ) : (
            <span className="size-1 rounded-full bg-current" />
          )}
          {evaluated
            ? '평가 완료'
            : cancelled
              ? '평가 취소됨'
              : active
                ? '평가 중'
                : running
                  ? '대기 중'
                  : '비교 모델'}
        </span>
      </header>
      <div className="mt-3 flex items-center gap-3">
        <span
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/80"
          style={{ color: tone }}
        >
          <Cpu size={22} strokeWidth={1.4} />
        </span>
        <div ref={name} className="min-w-0">
          <h2 className="m-0 truncate text-xl font-semibold tracking-tight">
            {model.split(' · ')[0]}
          </h2>
          <p className="m-0 mt-0.5 text-xs text-muted-foreground">
            {model.split(' · ')[1]}
          </p>
        </div>
      </div>
      <ModelEvaluation
        model={model}
        metricsOverride={metrics}
        score={score}
        active={active}
        tone={tone}
      />
      {completed ? (
        <Button
          variant="ghost"
          className="h-9 w-full rounded-lg bg-white/80 text-xs shadow-none hover:bg-white"
          onClick={onDetails}
          disabled={cancelled && score === null}
        >
          자세히 보기
          <ArrowUpRight size={14} />
        </Button>
      ) : running ? (
        <Button
          variant="ghost"
          disabled
          className="h-9 w-full rounded-lg bg-white/40 text-xs"
        >
          <LockKeyhole size={13} />
          모델 변경 잠김
        </Button>
      ) : (
        <FormSelect
          aria-label={`모델 ${letter} 선택`}
          value={model}
          onValueChange={onChange}
          className="h-9 min-h-9 border-0 bg-white/80 text-xs shadow-none"
        >
          {modelOptions.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </FormSelect>
      )}
    </article>
  );
}
