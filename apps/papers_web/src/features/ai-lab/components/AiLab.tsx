'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { SkeletonState } from '@/components/common/LoadingState';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { useLabExperiment } from '../hooks/useLabExperiment';
import { ModelCard } from './ModelCard';
import { ComparisonRadar } from './ComparisonRadar';
import { LabRunControls } from './LabRunControls';
import { demoAxes, demoProfile, modelTones } from '../utils/comparison';
import { useEnter } from '@/lib/motion/use-enter';
export function AiLab() {
  const repository = useDepartmentDocuments();
  if (!repository.ready) return <SkeletonState />;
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
  return <AiLabWorkspace repository={repository} />;
}
function AiLabWorkspace({
  repository,
}: {
  repository: ReturnType<typeof useDepartmentDocuments>;
}) {
  const lab = useLabExperiment(),
    router = useRouter();
  const [detail, setDetail] = useState<number | null>(null),
    [reportId, setReportId] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useEnter(root, { y: 10, duration: 0.4 });
  const running = lab.phase === 'running',
    done = lab.phase === 'done';
  const report = () => {
    if (reportId) {
      router.push(`/documents/${reportId}`);
      return;
    }
    const results = lab.models
      .map(
        (m, i) =>
          `${String.fromCharCode(65 + i)} · ${m}: ${lab.scores[i]} / 100 (모의 종합 점수)\n${demoAxes.map((axis, j) => `${axis}: ${demoProfile(m)[j]}`).join(' · ')}`,
      )
      .join('\n\n');
    const id = repository.createLabReport(
      `AI LAB 모델 비교 — ${new Date().toLocaleDateString('ko-KR')}`,
      `모의 실험 보고서입니다. 실제 모델 평가 결과가 아닙니다.\n\n평가 입력: ${lab.file?.name}\n공통 요청 속도: 초당 ${lab.requests}개\n대화 맥락 유지: ${lab.context ? '사용' : '미사용'}\n\n${results}\n\n지표와 점수는 화면 시연용입니다. 실제 평가지표와 선정 기준은 AI 담당 설계 예정이며, 위 예시 점수로 실제 모델의 품질을 판단하지 않습니다.`,
    );
    if (id) {
      setReportId(id);
      router.push(`/documents/${id}`);
    }
  };
  return (
    <div
      ref={root}
      data-workspace
      data-view="AI LAB"
      data-ai-lab
      className="flex w-full min-w-0 flex-col gap-4"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-[10px] font-medium tracking-[.12em] text-muted-foreground">
            BADUKI / MODEL WORKBENCH
          </p>
          <h1 className="m-0 text-[28px] leading-tight font-semibold tracking-tight">
            AI LAB<span className="ml-1 text-primary">.</span>
          </h1>
          <p className="pt-2 text-[12px] text-muted-foreground">
            같은 조건으로 바둑이 후보 모델을 비교해 보세요.
          </p>
        </div>
        <span className="rounded-full border border-border px-3 py-1 text-[10px] text-muted-foreground">
          모의 실험 ·{' '}
          {lab.phase === 'ready' ? '준비' : running ? '평가 중' : '완료'}
        </span>
      </header>
      <section
        className="grid gap-3 md:grid-cols-3"
        aria-label="비교 후보 모델"
      >
        {lab.models.map((model, i) => (
          <ModelCard
            key={i}
            index={i}
            model={model}
            onChange={(value) =>
              lab.setModels((current) =>
                current.map((m, j) => (i === j ? value : m)),
              )
            }
            running={running}
            active={lab.active === i}
            score={lab.scores[i]}
            completed={done}
            onDetails={() => setDetail(i)}
          />
        ))}
      </section>
      <ComparisonRadar models={lab.models} scores={lab.scores} />
      <LabRunControls
        lab={lab}
        onReport={report}
        onReset={() => setReportId(null)}
      />
      <p className="text-[10px] leading-relaxed text-muted-foreground">
        시연용 모델·점수·지표입니다. 실제 평가 기준은 AI 담당 설계 후 연결하며,
        첨부 파일은 서버로 전송되지 않아요.
      </p>
      <Dialog
        open={detail !== null}
        onOpenChange={(open) => {
          if (!open) setDetail(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {detail !== null ? lab.models[detail] : ''}
            </DialogTitle>
            <DialogDescription>
              모의 평가 결과 · 실제 모델 성능 측정값이 아닙니다.
            </DialogDescription>
          </DialogHeader>
          {detail !== null && (
            <div className="space-y-4">
              <div className="flex items-baseline gap-2">
                <strong className="text-5xl font-semibold tabular-nums">
                  {lab.scores[detail]}
                </strong>
                <span className="text-[12px] text-muted-foreground">
                  / 100 · 모의 종합 점수
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                {demoAxes.map((axis, i) => (
                  <div key={axis} className="rounded-lg bg-muted/60 p-3">
                    <dt className="text-[11px] text-muted-foreground">
                      {axis}
                    </dt>
                    <dd
                      className="m-0 mt-1 text-[18px] font-semibold"
                      style={{ color: modelTones[detail] }}
                    >
                      {demoProfile(lab.models[detail])[i]}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="break-all text-[11px] text-muted-foreground">
                {lab.file?.name} · 초당 {lab.requests}개 · 맥락{' '}
                {lab.context ? '유지' : '미유지'}
              </p>
            </div>
          )}
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setDetail(null)}>
              닫기
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
