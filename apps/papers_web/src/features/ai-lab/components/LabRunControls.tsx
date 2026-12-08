'use client';
import { useRef, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  LockKeyhole,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';
import { Button, FormSelect } from '@/components/ui';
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
  const input = useRef<HTMLInputElement>(null),
    [drag, setDrag] = useState(false);
  const running = lab.phase === 'running',
    done = lab.phase === 'done';
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-[11px] text-muted-foreground">
          {running
            ? `${String.fromCharCode(65 + lab.active)} 모델 평가 중 · A → B → C 순서로 진행해요`
            : done
              ? '비교가 완료됐어요. 자세히 살펴보고 보고서로 남기세요.'
              : '같은 CSV, 같은 조건에서 세 모델을 비교해요.'}
        </p>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <label className="flex items-center gap-2">
            초당 요청
            <FormSelect
              aria-label="초당 요청 수"
              value={String(lab.requests)}
              onValueChange={(value) => lab.setRequests(Number(value))}
              disabled={lab.phase !== 'ready'}
              className="h-7 min-h-7 w-16 py-0 text-[11px]"
            >
              {[1, 2, 3, 5].map((n) => (
                <option value={String(n)} key={n}>
                  {n}개
                </option>
              ))}
            </FormSelect>
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              className="size-3 accent-primary"
              checked={lab.context}
              disabled={lab.phase !== 'ready'}
              onChange={(e) => lab.setContext(e.target.checked)}
            />
            대화 맥락 유지
          </label>
        </div>
      </div>
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          {done ? (
            <Button
              variant="outline"
              className="h-16 w-full rounded-xl border-dashed text-[12px] shadow-none"
              onClick={() => {
                lab.reset();
                onReset();
                if (input.current) input.current.value = '';
              }}
            >
              <RotateCcw size={15} /> 다시하기
            </Button>
          ) : (
            <button
              type="button"
              disabled={running}
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                if (!running) setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                lab.accept(Array.from(e.dataTransfer.files));
              }}
              className={`flex min-h-16 w-full items-center justify-start gap-3 rounded-xl border border-dashed px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${drag ? 'border-primary bg-primary/5' : 'border-border bg-muted/25 hover:bg-muted/50'}`}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-muted-foreground">
                {running ? (
                  <LockKeyhole size={17} />
                ) : lab.file ? (
                  <FileSpreadsheet size={17} />
                ) : (
                  <Upload size={17} />
                )}
              </span>
              <span className="min-w-0">
                <strong className="block truncate text-[12px] font-medium">
                  {lab.file?.name ??
                    '평가용 CSV를 끌어 놓거나 클릭해 첨부하세요'}
                </strong>
                <span className="mt-1 block text-[10px] text-muted-foreground">
                  {running
                    ? '평가 중에는 파일과 모델을 변경할 수 없어요'
                    : '.csv 파일 1개 · 세 모델에 동일하게 적용'}
                </span>
              </span>
            </button>
          )}
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            aria-label="평가 CSV 첨부"
            disabled={lab.phase !== 'ready'}
            onChange={(e) => lab.accept(Array.from(e.target.files ?? []))}
          />
        </div>
        <Button
          disabled={running || (!done && !lab.file)}
          onClick={done ? onReport : lab.start}
          className="h-10 min-w-36 rounded-lg px-4 text-[12px]"
        >
          {running ? (
            <>
              <LockKeyhole size={15} /> 평가 중
            </>
          ) : done ? (
            <>
              보고서 작성하기 <ArrowRight size={15} />
            </>
          ) : (
            <>
              비교하기 <ArrowRight size={15} />
            </>
          )}
        </Button>
      </div>
      {lab.error && (
        <p role="alert" className="text-[12px] text-destructive">
          {lab.error}
        </p>
      )}
    </div>
  );
}
