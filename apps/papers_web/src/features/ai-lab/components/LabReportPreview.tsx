'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { z } from 'zod';
import { labReportStatusSchema } from '@papers/schemas';
import { Button } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import {
  documentListKey,
  documentRequest,
} from '@/features/documents/api/documents-v2';
import { homeKey } from '@/features/home/api/home-v2';
import type { useLabExperiment } from '../hooks/useLabExperiment';
import { createLabSnapshot } from '../utils/report';

type Lab = ReturnType<typeof useLabExperiment>;
export function LabReportPreview({
  lab,
  open,
  onClose,
  slot,
  createDemo,
  connected,
}: {
  lab: Lab;
  open: boolean;
  onClose: () => void;
  slot?: number;
  connected: boolean;
  createDemo: () => string | null | undefined;
}) {
  const client = useQueryClient(),
    router = useRouter();
  const lock = useRef(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const file = lab.fileName || lab.file?.name || '평가 데이터';
  const models = connected
    ? lab.models.flatMap((name, i) =>
        slot === undefined || slot === i
          ? [{ name, metrics: lab.slotMetrics[i] ?? [] }]
          : [],
      )
    : createLabSnapshot(lab.models, file, lab.guardrail, slot).models;
  const metricsByModel = models.map(
    ({ metrics }) => new Map(metrics.map((m) => [m.name, m] as const)),
  );
  const names = [
    ...new Set(metricsByModel.flatMap((items) => [...items.keys()])),
  ];
  const compare = models.length > 1 && names.length > 0;
  const display = (metric?: { value: number | null; unit: string }) =>
    metric?.value == null
      ? '—'
      : metric.value.toLocaleString('ko-KR', { maximumFractionDigits: 4 }) +
        metric.unit;
  const save = useMutation({
    retry: false,
    mutationFn: async () => {
      if (!connected) {
        const id = createDemo();
        if (!id) throw new Error('문서를 등록하지 못했어요.');
        return id;
      }
      let id = requestId;
      if (failed && id) {
        const response = await fetch(
          '/api/ailab/v1/runs/' +
            encodeURIComponent(lab.runId!) +
            '/reports/' +
            encodeURIComponent(id) +
            '/retry',
          { method: 'POST', credentials: 'include' },
        );
        if (!response.ok && response.status !== 409)
          throw new Error('재시도 요청에 실패했어요.');
        setFailed(false);
      }
      if (!id) {
        const result = await lab.requestReport(slot);
        if (result?.documentId) return result.documentId;
        if (!result?.requestId)
          throw new Error('보고서 요청을 접수하지 못했어요.');
        id = result.requestId;
        setRequestId(id);
      }

      for (let i = 0; i < 120; i++) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        const status: z.infer<typeof labReportStatusSchema> =
          await documentRequest(
            'lab-reports/' + encodeURIComponent(id),
            labReportStatusSchema,
          );
        if (status.request_id !== id)
          throw new Error('보고서 요청 번호가 일치하지 않아요.');
        if (status.status === 'completed' && status.document_id)
          return status.document_id;
        if (status.status === 'cancelled')
          throw new Error('취소된 보고서 요청입니다.');
        if (status.status === 'failed') setFailed(true);
        if (status.status === 'failed')
          throw new Error(
            '보고서 생성에 실패했어요. 요청 상태를 확인해 주세요.',
          );
      }
      throw new Error(
        '처리가 지연되고 있어요. 기존 요청의 상태를 다시 확인해 주세요.',
      );
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: documentListKey });
      void client.invalidateQueries({ queryKey: homeKey });
    },
    onSettled: () => {
      lock.current = false;
    },
  });
  const disabled =
    lab.wasCancelled ||
    lab.cancelling ||
    lab.phase !== 'done' ||
    (connected && (!lab.runId || !lab.isConnected));
  return (
    <WorkspaceDialog
      title="AI LAB 보고서 미리보기"
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
      reportFooter={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            role={save.isError ? 'alert' : 'status'}
            className="text-xs text-muted-foreground"
          >
            {save.isError
              ? lab.error || save.error.message
              : save.data
                ? 'LAB팀 검토 문서로 등록했어요.'
                : save.isPending
                  ? '보고서 작성 중입니다. 창을 닫아도 생성은 계속됩니다.'
                  : '생성 후 LAB팀 팀장이 검토합니다. 보고서 본문은 수정할 수 없어요.'}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              닫기
            </Button>
            {save.data ? (
              <Button onClick={() => router.push('/documents/' + save.data)}>
                문서 열기
              </Button>
            ) : (
              <Button
                disabled={save.isPending || disabled}
                onClick={() => {
                  if (!lock.current) {
                    lock.current = true;
                    save.mutate();
                  }
                }}
              >
                {save.isPending
                  ? '생성 중…'
                  : save.isError
                    ? requestId && !failed
                      ? '상태 다시 확인'
                      : '다시 시도'
                    : '생성하기'}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <article className="my-4 min-w-0 rounded-xl border border-border bg-background p-5 sm:p-7">
        <p className="m-0 text-xs font-semibold text-primary">
          {connected ? 'AI LAB' : 'AI LAB · 모의 평가'}
        </p>
        <h3 className="mt-2 mb-0 text-xl font-semibold">
          {slot === undefined ? '모델 성능 비교' : '단일 모델 평가'}
        </h3>
        <p className="mt-2 mb-5 text-sm text-muted-foreground [overflow-wrap:anywhere]">
          {file} · 가드레일 {lab.guardrail ? '사용' : '미사용'}
        </p>
        {compare && (
          <table className="hidden w-full table-fixed border-collapse text-right text-sm tabular-nums sm:table">
            <caption className="sr-only">평가 지표별 모델 비교</caption>
            <thead>
              <tr className="bg-muted/60">
                <th
                  scope="col"
                  className="rounded-l-lg px-3 py-3 text-left font-medium text-muted-foreground"
                >
                  평가 지표
                </th>
                {models.map(({ name }, i) => (
                  <th
                    scope="col"
                    className="px-3 py-3 align-top font-semibold [overflow-wrap:anywhere] last:rounded-r-lg"
                    key={i}
                  >
                    <span className="mb-1 block text-xs font-medium text-primary">
                      모델 {String.fromCharCode(65 + i)}
                    </span>
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {names.map((name) => (
                <tr key={name} className="border-b border-border last:border-0">
                  <th
                    scope="row"
                    className="px-3 py-3 text-left font-medium [overflow-wrap:anywhere]"
                  >
                    {name}
                  </th>
                  {metricsByModel.map((items, i) => (
                    <td className="px-3 py-3 [overflow-wrap:anywhere]" key={i}>
                      {display(items.get(name))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className={compare ? 'sm:hidden' : undefined}>
          {models.map(({ name, metrics }, i) => (
            <section className="border-t border-border py-4" key={i}>
              <h4 className="m-0 text-base font-semibold [overflow-wrap:anywhere]">
                {name}
              </h4>
              {metrics.length ? (
                <dl className="mt-4 mb-0 grid grid-cols-2 gap-4 sm:grid-cols-3">
                  {metrics.map(({ name, value, unit }, j) => (
                    <div key={j}>
                      <dt className="text-xs text-muted-foreground">{name}</dt>
                      <dd className="m-0 mt-1 font-semibold tabular-nums">
                        {display({ value, unit })}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="text-sm text-muted-foreground">
                  표시할 평가 지표가 없어요.
                </p>
              )}
            </section>
          ))}
        </div>{' '}
      </article>
    </WorkspaceDialog>
  );
}
