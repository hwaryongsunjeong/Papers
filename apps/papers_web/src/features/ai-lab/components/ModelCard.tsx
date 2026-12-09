'use client';
import { LockKeyhole, ArrowUpRight, Check, Cpu } from 'lucide-react';
import { Button, FormSelect } from '@/components/ui';
import { demoModels } from '../utils/models';
import { modelTones } from '../utils/comparison';
import { useModelCardMotion } from '../hooks/useModelCardMotion';
import { RadialCriteriaChart } from './RadialCriteriaChart';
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
  const evaluated = score !== null && !active;
  return (
    <article
      ref={card}
      data-model-card
      className="relative min-w-0 overflow-hidden rounded-xl bg-[#f4f5f7] p-4"
      style={{ background: ['#f0f4f7', '#f3f0f6', '#eff5f2'][index] }}
    >
      <header className="flex items-center justify-between gap-3">
        <span
          className="text-[10px] font-semibold tracking-[.12em]"
          style={{ color: tone }}
        >
          MODEL {letter}
        </span>
        <span
          ref={lock}
          className="flex items-center gap-1 text-[10px] text-muted-foreground"
        >
          {evaluated ? (
            <Check size={12} />
          ) : running ? (
            <LockKeyhole size={12} />
          ) : (
            <span className="size-1 rounded-full bg-current" />
          )}
          {evaluated
            ? '평가 완료'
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
        <div className="min-w-0">
          <h2 className="m-0 truncate text-[20px] font-semibold tracking-tight">
            {model.split(' · ')[0]}
          </h2>
          <p className="m-0 mt-0.5 text-[10px] text-muted-foreground">
            {model.split(' · ')[1]}
          </p>
        </div>
      </div>
      <RadialCriteriaChart
        model={model}
        score={score}
        active={active}
        tone={tone}
      />
      <div className="mb-4 flex items-center justify-between gap-2 px-1 text-[10px] text-muted-foreground">
        <span>24개 평가 항목</span>
        <span>칸을 가리켜 항목별 점수 확인</span>
      </div>
      {completed ? (
        <Button
          variant="ghost"
          className="h-9 w-full rounded-lg bg-white/80 text-[12px] shadow-none hover:bg-white"
          onClick={onDetails}
        >
          평가 결과 보기
          <ArrowUpRight size={14} />
        </Button>
      ) : running ? (
        <Button
          variant="ghost"
          disabled
          className="h-9 w-full rounded-lg bg-white/40 text-[12px]"
        >
          <LockKeyhole size={13} />
          모델 변경 잠김
        </Button>
      ) : (
        <FormSelect
          aria-label={`모델 ${letter} 선택`}
          value={model}
          onValueChange={onChange}
          className="h-9 min-h-9 border-0 bg-white/80 text-[12px] shadow-none"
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
