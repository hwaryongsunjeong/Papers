'use client';
import {
  Button,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { modelTones } from '../utils/comparison';
import { demoMetrics, demoMetricDetails } from '../utils/metrics';
import type { LabMetric, LabMetricDetail } from '../hooks/useLabExperiment';
import { LabModelDashboard } from './LabModelDashboard';
export function EvaluationDetails({
  model,
  metricsOverride,
  detailsOverride,
  isConnected,
  index,
  fileName,
  guardrail,
  onClose,
  onReport,
  reportDisabled = false,
}: {
  model: string;
  metricsOverride?: LabMetric[] | null;
  detailsOverride?: LabMetricDetail[] | null;
  isConnected?: boolean;
  index: number;
  fileName?: string;
  guardrail: boolean;
  onClose: () => void;
  onReport: () => void;
  reportDisabled?: boolean;
}) {
  // 실제 서버 연결 모드에서는 모의 데이터로 절대 폴백하지 않는다.
  const metrics = isConnected
    ? (metricsOverride ?? [])
    : (metricsOverride ?? demoMetrics(model));
  const details = isConnected
    ? (detailsOverride ?? [])
    : (detailsOverride ?? demoMetricDetails(model));
  return (
    <DialogContent
      fitToMain
      showCloseButton={false}
      className="flex min-h-0 flex-col gap-5 overflow-hidden bg-[#fafafb] p-5 sm:p-7"
    >
      <DialogHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <DialogTitle>{model.split(' · ')[0]} 평가 상세</DialogTitle>
            <DialogDescription>
              {isConnected
                ? '실제 AI LAB 모델 평가 결과입니다.'
                : '모의 평가 결과 · 실제 모델 성능 측정값이 아닙니다.'}
            </DialogDescription>
          </div>
          <Button variant="outline" onClick={onClose}>
            닫기
          </Button>
        </div>
      </DialogHeader>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl bg-white p-4 text-xs text-muted-foreground">
          <span className="break-all">평가 파일 · {fileName}</span>
          <span>가드레일 · {guardrail ? 'ON' : 'OFF'}</span>
          <span>
            {metrics.length}개 핵심 지표 · {details.length}개 세부 항목
          </span>
        </div>
        <LabModelDashboard
          model={{
            name: model,
            metrics,
            details,
          }}
          color={modelTones[index]}
        />
      </div>
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-t border-border/60 pt-4">
        <p className="text-xs text-muted-foreground">
          지표의 방향과 단위를 함께 확인하세요.
        </p>
        <Button onClick={onReport} disabled={reportDisabled}>
          보고서 작성하기
        </Button>
      </footer>
    </DialogContent>
  );
}
