'use client';
import { useRef, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  RotateCcw,
  ArrowRight,
  ShieldCheck,
  FlaskConical,
} from 'lucide-react';
import { Button, Switch, FormSelect, Slider } from '@/components/ui';
import { demoModels } from '../utils/models';
import { requestRate, requestRateTicks } from '../utils/requestRate';
import type { useLabExperiment } from '../hooks/useLabExperiment';
export function LabRunControls({
  lab,
  onReport,
  onReset,
}: {
  lab: ReturnType<typeof useLabExperiment>;
  onReport: () => void;
  onReset: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const modelOptions = lab.availableModels ?? demoModels;
  if (lab.phase !== 'ready')
    return (
      <footer className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-white/95 p-3 backdrop-blur-md">
        <div className="min-w-0 text-xs">
          <p role="status" className="font-medium">
            {lab.cancelling
              ? '평가 취소 중 · 실행 중인 요청과 모델을 정리하고 있어요'
              : lab.wasCancelled
                ? '평가가 취소됐어요'
                : lab.phase === 'running'
                  ? `${String.fromCharCode(65 + lab.active)} 모델 평가 중 · ${lab.active + 1} / 3`
                  : '비교가 완료됐어요'}
          </p>
          <p className="mt-1 truncate text-muted-foreground">
            {lab.fileName || lab.file?.name} · 가드레일{' '}
            {lab.guardrail ? 'ON' : 'OFF'} ·{' '}
            {lab.isConnected ? '실제 평가' : '모의 평가'}
          </p>
          {lab.reportNotice && (
            <p className="mt-1 text-primary">{lab.reportNotice}</p>
          )}
          {lab.error && (
            <p role="alert" className="mt-1 text-destructive">
              {lab.error}
            </p>
          )}
        </div>
        <div className="relative shrink-0" data-lab-actions>
          <div
            className={`flex flex-wrap gap-2 ${lab.phase === 'running' ? 'invisible' : ''}`}
            aria-hidden={lab.phase === 'running'}
            inert={lab.phase === 'running'}
          >
            <Button
              variant="outline"
              onClick={() => {
                lab.reset();
                onReset();
              }}
            >
              <RotateCcw size={14} />
              다른 조건으로 비교
            </Button>
            <Button onClick={onReport} disabled={lab.wasCancelled}>
              보고서 작성하기
              <ArrowRight size={14} />
            </Button>
          </div>
          {lab.phase === 'running' && (
            <div className="absolute inset-0 flex items-center justify-end gap-3">
              <div
                role="progressbar"
                aria-label="모델 평가 진행률"
                aria-valuemin={0}
                aria-valuemax={3}
                aria-valuenow={lab.active + 1}
                className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-500"
                  style={{ width: `${((lab.active + 1) / 3) * 100}%` }}
                />
              </div>
              <Button
                variant="outline"
                disabled={lab.cancelling || !lab.canCancel}
                onClick={() => {
                  if (
                    window.confirm(
                      '평가를 취소할까요? 완료된 결과는 남고, 남은 평가는 중단됩니다.',
                    )
                  )
                    void lab.cancel();
                }}
              >
                {lab.cancelling ? '취소 중…' : '평가 취소'}
              </Button>
            </div>
          )}
        </div>
      </footer>
    );
  return (
    <div
      className="absolute inset-0 z-20 grid place-items-center overflow-y-auto rounded-xl bg-white/55 p-4 backdrop-blur-[6px]"
      data-lab-setup
    >
      <section
        aria-label="모델 비교 설정"
        className="my-auto w-full max-w-xl rounded-2xl border border-white bg-white p-6 shadow-[0_16px_80px_#33203018] @min-[600px]/lab:p-8"
      >
        <div className="mb-5 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-xl bg-primary/8 text-primary">
            <FlaskConical size={22} />
          </span>
          <div>
            <h2 className="my-0 text-xl font-semibold">
              비교할 질문을 준비해 주세요
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              파일과 모델을 선택하면 비교 결과가 펼쳐집니다.
            </p>
          </div>
        </div>
        <div className="mb-5 grid grid-cols-1 gap-3 @min-[500px]/lab:grid-cols-3">
          {lab.models.map((model, i) => (
            <label key={i} className="grid gap-2 text-xs text-muted-foreground">
              MODEL {String.fromCharCode(65 + i)}
              <FormSelect
                aria-label={`비교 모델 ${String.fromCharCode(65 + i)}`}
                value={model}
                onValueChange={(value) =>
                  lab.setModels((current) =>
                    current.map((v, j) => (i === j ? value : v)),
                  )
                }
                className="bg-muted/60 text-foreground"
              >
                {modelOptions.map((m) => (
                  <option key={m} value={m}>
                    {m.split(' · ')[0]}
                  </option>
                ))}
              </FormSelect>
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            lab.accept(Array.from(e.dataTransfer.files));
          }}
          className={`flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-5 text-center transition-colors ${drag ? 'border-primary bg-primary/10' : 'border-primary/25 bg-[#faf6f7] hover:bg-primary/8'}`}
        >
          {lab.file ? (
            <FileSpreadsheet size={25} className="text-primary" />
          ) : (
            <Upload size={25} className="text-primary" />
          )}
          <strong className="max-w-full truncate text-sm font-medium">
            {lab.file?.name ?? '평가 질문 파일 첨부'}
          </strong>
          <span className="text-xs text-muted-foreground">
            CSV 파일을 끌어 놓거나 클릭해서 선택하세요
          </span>
        </button>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          aria-label="평가 CSV 첨부"
          onChange={(e) => lab.accept(Array.from(e.target.files ?? []))}
        />
        <label className="mt-5 flex items-center gap-3">
          <ShieldCheck size={18} className="text-primary" />
          <span className="flex-1 text-sm font-medium">
            가드레일
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {lab.guardrail ? 'ON' : 'OFF'}
            </span>
          </span>
          <Switch
            aria-label="가드레일"
            checked={lab.guardrail}
            onCheckedChange={lab.setGuardrail}
          />
        </label>
        <div className="mt-4 mb-5">
          <p
            id="lab-request-rate"
            className="m-0 flex items-baseline gap-1.5 text-sm font-medium"
          >
            전송 횟수
            <span className="text-xs font-normal text-muted-foreground">
              (초당 {lab.requestRate}회)
            </span>
          </p>
          <Slider
            aria-labelledby="lab-request-rate"
            min={requestRate.min}
            max={requestRate.max}
            step={requestRate.step}
            value={[lab.requestRate]}
            onValueChange={([value]) => lab.setRequestRate(value)}
            className="mt-3"
          />
          {/* 손잡이(16px)는 막대 끝에서 반만큼 안쪽에 멈춘다. 눈금도 양쪽 8px 안쪽에서 같은 비율로 놓는다. */}
          <ol
            data-rate-ticks
            aria-hidden
            className="relative mx-2 mt-1.5 mb-0 h-6 list-none p-0 text-[11px] text-muted-foreground tabular-nums"
          >
            {requestRateTicks.map((tick) => (
              <li
                key={tick.value}
                className="absolute top-0 flex -translate-x-1/2 flex-col items-center gap-0.5"
                style={{ left: `${tick.percent}%` }}
              >
                <i className="block h-1.5 w-px bg-border" />
                <span>{tick.value}</span>
              </li>
            ))}
          </ol>
        </div>
        {lab.error && (
          <p role="alert" className="mb-3 text-xs text-destructive">
            {lab.error}
          </p>
        )}
        <Button
          disabled={!lab.file}
          onClick={lab.start}
          className="h-11 w-full"
        >
          비교하기
          <ArrowRight size={16} />
        </Button>
      </section>
    </div>
  );
}
