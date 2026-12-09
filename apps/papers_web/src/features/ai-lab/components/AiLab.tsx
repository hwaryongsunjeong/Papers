'use client';
import { PageTitle } from '@/components/common/PageTitle';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog } from '@/components/ui';
import { EvaluationDetails } from './EvaluationDetails';
import { SkeletonState } from '@/components/common/LoadingState';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { useLabExperiment } from '../hooks/useLabExperiment';
import { ModelCard } from './ModelCard';
import { LabRunControls } from './LabRunControls';
import { createLabSnapshot, labReportSummary } from '../utils/report';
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
        <PageTitle className="text-2xl font-semibold">AI LAB</PageTitle>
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
    const snapshot = createLabSnapshot(
      lab.models,
      lab.file?.name ?? '',
      lab.guardrail,
    );
    const id = repository.createLabReport(
      `AI LAB 모델 비교 — ${new Date().toLocaleDateString('ko-KR')}`,
      labReportSummary(snapshot),
      snapshot,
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
      className="@container/lab relative mx-auto flex w-full min-w-0 flex-1 flex-col gap-4"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <PageTitle className="m-0 text-2xl font-bold tracking-tight sm:text-3xl">
            AI LAB
          </PageTitle>
        </div>
      </header>
      <div
        className={`relative flex min-h-0 flex-1 flex-col gap-4 ${lab.phase === 'ready' ? 'min-h-[600px] @max-[900px]/lab:h-[640px] @max-[900px]/lab:flex-none' : ''}`}
      >
        <section
          inert={lab.phase === 'ready'}
          className={`grid flex-1 gap-4 @min-[900px]/lab:grid-cols-3 ${lab.phase === 'ready' ? 'overflow-hidden' : ''}`}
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
        <LabRunControls
          lab={lab}
          onReport={report}
          onReset={() => setReportId(null)}
        />
      </div>
      <Dialog
        open={detail !== null}
        onOpenChange={(open) => {
          if (!open) setDetail(null);
        }}
      >
        {detail !== null && (
          <EvaluationDetails
            model={lab.models[detail]}
            index={detail}
            fileName={lab.file?.name}
            guardrail={lab.guardrail}
            onClose={() => setDetail(null)}
            onReport={() => {
              setDetail(null);
              report();
            }}
          />
        )}
      </Dialog>
    </div>
  );
}
