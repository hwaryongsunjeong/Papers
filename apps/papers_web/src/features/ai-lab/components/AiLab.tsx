'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Upload,
  FileSpreadsheet,
  LockKeyhole,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { useLabExperiment } from '../hooks/useLabExperiment';
import { ModelCard } from './ModelCard';
import { useEnter } from '@/lib/motion/use-enter';
export function AiLab() {
  const lab = useLabExperiment();
  const repository = useDepartmentDocuments();
  const router = useRouter();
  const [detail, setDetail] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  useEnter(root, { y: 12, duration: 0.4 });
  if (
    repository.identity.department !== 'lab' ||
    repository.identity.role === 'CEO'
  )
    return (
      <section className="p-10">
        <h1 className="text-2xl font-semibold">AI LAB</h1>
        <p className="mt-3 text-muted-foreground">
          LAB팀 직원과 팀장이 이용할 수 있어요.
        </p>
      </section>
    );
  const running = lab.phase === 'running';
  const done = lab.phase === 'done';
  const report = () => {
    if (reportId) {
      router.push(`/documents/${reportId}`);
      return;
    }
    const id = repository.createLabReport(
      `AI LAB 모델 비교 — ${new Date().toLocaleDateString('ko-KR')}`,
      `모의 실험 보고서입니다. 실제 모델 평가 결과가 아닙니다.\n\n평가 입력: ${lab.file?.name}\n공통 요청 속도: 초당 ${lab.requests}개\n대화 맥락 유지: ${lab.context ? '사용' : '미사용'}\n\n${lab.models.map((m, i) => `${String.fromCharCode(65 + i)} · ${m}: ${lab.scores[i]} / 100 (모의 점수)`).join('\n')}\n\n평가지표와 선정 기준: AI 담당 설계 예정. 위 예시 점수로 실제 모델의 품질을 판단하지 않습니다.`,
    );
    if (id) {
      setReportId(id);
      router.push(`/documents/${id}`);
    }
  };
  return (
    <div
      ref={root}
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-5"
      data-workspace
      data-view="AI LAB"
      data-ai-lab
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-1 text-xs text-muted-foreground">
            LAB팀 · 모델 비교
          </p>
          <h1 className="m-0 pt-1 text-[28px] font-bold tracking-tight leading-tight">
            AI LAB
          </h1>
          <p className="pt-2 text-sm text-muted-foreground">
            같은 질문으로 비교하고, 바둑이의 다음 모델을 한 장의 보고서로
            남겨보세요.
          </p>
        </div>
        <span className="mt-1 rounded-md bg-muted px-2.5 py-1 text-xs text-muted-foreground">
          모의 실험
        </span>
      </header>
      <section className="rounded-xl border border-border bg-[#f8f8fa] p-5 max-sm:p-3">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">
            비교할 모델 <span className="ml-1 text-muted-foreground">3</span>
          </h2>
          <span className="text-xs text-muted-foreground">
            A → B → C 순서로 평가해요
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {lab.models.map((model, i) => (
            <ModelCard
              key={i}
              index={i}
              model={model}
              onChange={(value) =>
                lab.setModels((current) =>
                  current.map((m, j) => (j === i ? value : m)),
                )
              }
              running={running}
              active={lab.active === i}
              score={lab.scores[i]}
              completed={done}
              onDetails={() => setDetail(i)}
            />
          ))}
        </div>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <p role="status" className="text-sm text-muted-foreground">
          {running
            ? `모델 ${String.fromCharCode(65 + lab.active)} 평가 중 · A → B → C 순서로 진행해요`
            : done
              ? '세 모델의 비교가 끝났어요. 결과를 살펴보고 보고서로 남겨보세요.'
              : '세 모델에 같은 CSV와 평가 옵션을 적용해요.'}
        </p>
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <label className="flex items-center gap-2">
            초당 요청{' '}
            <select
              aria-label="초당 요청 수"
              disabled={lab.phase !== 'ready'}
              value={lab.requests}
              onChange={(e) => lab.setRequests(Number(e.target.value))}
              className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
            >
              {[1, 2, 3, 5].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              className="size-3.5 accent-primary"
              disabled={lab.phase !== 'ready'}
              checked={lab.context}
              onChange={(e) => lab.setContext(e.target.checked)}
            />
            대화 맥락 유지
          </label>
        </div>
      </div>
      <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          {done ? (
            <Button
              variant="outline"
              className="h-[76px] w-full rounded-xl border-dashed font-medium shadow-none"
              onClick={() => {
                lab.reset();
                setReportId(null);
                if (input.current) input.current.value = '';
              }}
            >
              <RotateCcw size={18} />
              다시하기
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
              className={`flex min-h-[76px] w-full items-center justify-start gap-3 rounded-xl border border-dashed px-4 py-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${drag ? 'border-primary bg-primary/5' : 'border-border bg-muted/30 hover:bg-muted/60'}`}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-background text-muted-foreground">
                {running ? (
                  <LockKeyhole size={20} />
                ) : lab.file ? (
                  <FileSpreadsheet size={22} />
                ) : (
                  <Upload size={20} />
                )}
              </span>
              <span className="min-w-0">
                <strong className="block truncate text-sm font-medium">
                  {lab.file?.name ?? 'CSV 파일을 끌어 놓거나 클릭해 첨부하세요'}
                </strong>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {running
                    ? '평가가 끝날 때까지 입력을 변경할 수 없어요'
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
          onClick={done ? report : lab.start}
          className="h-11 min-w-36 rounded-xl px-5 text-sm"
        >
          {running ? (
            <>
              <LockKeyhole size={18} />
              평가 중
            </>
          ) : done ? (
            <>
              보고서 작성하기 <ArrowRight size={17} />
            </>
          ) : (
            <>
              비교하기 <ArrowRight size={17} />
            </>
          )}
        </Button>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        프리뷰에서는 시연용 모델과 점수를 사용하며, 첨부 파일은 서버로 전송되지
        않아요.
      </p>
      {lab.error && (
        <p role="alert" className="text-sm text-red-600">
          {lab.error}
        </p>
      )}
      <Dialog
        open={detail !== null}
        onOpenChange={(open) => {
          if (!open) setDetail(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {detail !== null ? lab.models[detail] : ''} · 모의 평가 결과
            </DialogTitle>
            <DialogDescription>
              시연용 결과이며 실제 모델 성능 측정값이 아닙니다.
            </DialogDescription>
          </DialogHeader>
          {detail !== null && (
            <div className="space-y-4">
              <p className="text-5xl font-semibold">
                {lab.scores[detail]}
                <span className="ml-2 text-sm text-muted-foreground">
                  / 100
                </span>
              </p>
              <dl className="grid grid-cols-[90px_1fr] gap-3 text-sm">
                <dt>입력</dt>
                <dd className="break-all">{lab.file?.name}</dd>
                <dt>요청 속도</dt>
                <dd>초당 {lab.requests}개</dd>
                <dt>맥락 유지</dt>
                <dd>{lab.context ? '사용' : '미사용'}</dd>
              </dl>
              <p className="text-xs leading-6 text-muted-foreground">
                상세 평가지표·대화별 결과·후보 모델은 AI 담당의 결과 계약이
                정해지면 연결합니다.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
