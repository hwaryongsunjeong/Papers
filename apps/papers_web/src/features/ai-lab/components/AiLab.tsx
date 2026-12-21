'use client';
import { pageLayouts } from '@/components/common/pageLayouts';
import { PageTitle } from '@/components/common/PageTitle';

import { useRef, useState } from 'react';
import { LabReportPreview } from './LabReportPreview';
import { Dialog } from '@/components/ui';
import { EvaluationDetails } from './EvaluationDetails';
import { SkeletonState } from '@/components/common/LoadingState';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { useProduct } from '@/providers/ProductProvider';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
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
    repository.identity.role === 'ADMIN'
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
  const product = useProduct();
  const authIdentity = useAuthenticatedIdentity();
  const connected = Boolean(product || authIdentity);
  const lab = useLabExperiment({ connected });
  const [detail, setDetail] = useState(0);
  const [detailOpen, setDetailOpen] = useState(false);
  const [preview, setPreview] = useState<number | 'all' | null>(null);
  const [runKey, setRunKey] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  useEnter(root, { y: 10, duration: 0.4 });
  const running = lab.phase === 'running',
    done = lab.phase === 'done';
  const createDemo = (selectedModel?: number) => {
    const snapshot = createLabSnapshot(
      lab.models,
      lab.fileName || lab.file?.name || '',
      lab.guardrail,
      selectedModel,
    );
    const id = repository.createLabReport(
      `AI LAB ${selectedModel === undefined ? '모델 비교' : lab.models[selectedModel].split(' · ')[0] + ' 평가'} — ${new Date().toLocaleDateString('ko-KR')}`,
      labReportSummary(snapshot),
      snapshot,
    );
    return id;
  };
  return (
    <div
      ref={root}
      data-workspace
      data-view="AI LAB"
      data-ai-lab
      className={pageLayouts.lab}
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
          className={`grid gap-4 @min-[900px]/lab:grid-cols-3 ${lab.phase === 'ready' ? 'flex-1 overflow-hidden' : ''}`}
          aria-label="비교 후보 모델"
        >
          {lab.models.map((model, i) => (
            <ModelCard
              key={i}
              index={i}
              model={model}
              availableModels={lab.availableModels}
              metrics={lab.slotMetrics[i]}
              onChange={(value) =>
                lab.setModels((current) =>
                  current.map((m, j) => (i === j ? value : m)),
                )
              }
              running={running}
              active={lab.active === i}
              score={lab.scores[i]}
              completed={done}
              cancelled={lab.wasCancelled}
              onDetails={() => {
                setDetail(i);
                setDetailOpen(true);
              }}
            />
          ))}
        </section>
        <LabRunControls
          lab={lab}
          onReport={() => setPreview('all')}
          onReset={() => {
            setPreview(null);
            setRunKey((n) => n + 1);
          }}
        />
      </div>
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <EvaluationDetails
          model={lab.models[detail]}
          metricsOverride={lab.slotMetrics[detail]}
          detailsOverride={lab.slotDetails[detail]}
          isConnected={lab.isConnected}
          reportDisabled={!done || lab.wasCancelled || lab.cancelling}
          index={detail}
          fileName={lab.fileName || lab.file?.name}
          guardrail={lab.guardrail}
          onClose={() => setDetailOpen(false)}
          onReport={() => {
            setDetailOpen(false);
            setPreview(detail);
          }}
        />
      </Dialog>
      {done &&
        (['all', 0, 1, 2] as const).map((scope) => {
          const slot = scope === 'all' ? undefined : scope;
          return (
            <LabReportPreview
              key={String(lab.runId ?? runKey) + '-' + scope}
              lab={lab}
              slot={slot}
              connected={connected}
              open={preview === scope}
              onClose={() => setPreview(null)}
              createDemo={() => createDemo(slot)}
            />
          );
        })}
    </div>
  );
}
