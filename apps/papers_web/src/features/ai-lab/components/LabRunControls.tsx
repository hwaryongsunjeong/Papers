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
    <div className="mx-auto w-full max-w-[900px] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
          초당 평가 요청
          <FormSelect
            aria-label="초당 요청 수"
            value={String(lab.requests)}
            onValueChange={(v) => lab.setRequests(Number(v))}
            disabled={lab.phase !== 'ready'}
            className="h-7 min-h-7 w-16 border-0 bg-muted py-0 text-[11px]"
          >
            {[1, 2, 3, 5].map((n) => (
              <option value={String(n)} key={n}>
                {n}개
              </option>
            ))}
          </FormSelect>
        </label>
        <p role="status" className="m-0 text-[11px] text-muted-foreground">
          {running
            ? `${String.fromCharCode(65 + lab.active)} 모델 평가 중 · ${lab.active + 1} / 3`
            : done
              ? '평가가 끝났어요. 결과를 보고서로 남겨보세요.'
              : ''}
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="min-w-0 flex-1">
          {done ? (
            <Button
              variant="ghost"
              className="h-14 w-full rounded-xl bg-muted text-[12px]"
              onClick={() => {
                lab.reset();
                onReset();
                if (input.current) input.current.value = '';
              }}
            >
              <RotateCcw size={16} />
              다른 조건으로 비교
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
              className={`flex h-14 w-full items-center gap-3 rounded-xl border-0 px-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${drag ? 'bg-primary/10' : 'bg-[#f3f4f6] hover:bg-[#eaecef]'}`}
            >
              <span className="shrink-0 text-muted-foreground">
                {running ? (
                  <LockKeyhole size={20} />
                ) : lab.file ? (
                  <FileSpreadsheet size={20} />
                ) : (
                  <Upload size={20} />
                )}
              </span>
              <span className="min-w-0">
                <strong className="block truncate text-[12px] font-medium">
                  {lab.file?.name ?? '평가 질문 파일 첨부'}
                </strong>
                <span className="mt-0.5 block text-[10px] text-muted-foreground">
                  {running
                    ? '평가를 마칠 때까지 파일을 변경할 수 없어요'
                    : '질문이 담긴 CSV 1개를 선택하거나 여기에 놓으세요'}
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
          className="h-14 min-w-40 rounded-xl px-6 text-[12px]"
        >
          {running ? (
            <>
              <LockKeyhole size={15} />
              평가 중
            </>
          ) : done ? (
            <>
              보고서 작성하기
              <ArrowRight size={15} />
            </>
          ) : (
            <>
              비교하기
              <ArrowRight size={15} />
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
