'use client';
import { useLayoutEffect, useState } from 'react';
import {
  Button,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui';
import { modelTones } from '../utils/comparison';
import { demoMetrics, demoMetricDetails } from '../utils/metrics';
export function EvaluationDetails({
  model,
  index,
  fileName,
  guardrail,
  onClose,
  onReport,
}: {
  model: string;
  index: number;
  fileName?: string;
  guardrail: boolean;
  onClose: () => void;
  onReport: () => void;
}) {
  const [bounds, setBounds] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  }>();
  useLayoutEffect(() => {
    const main = document.querySelector('[data-app-main]');
    if (!main) return;
    const update = () => {
      const r = main.getBoundingClientRect();
      setBounds({
        left: r.left + 12,
        top: r.top + 12,
        width: r.width - 24,
        height: r.height - 24,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(main);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
  const details = demoMetricDetails(model),
    metrics = demoMetrics(model),
    tone = modelTones[index];
  return (
    <DialogContent
      showCloseButton={false}
      style={
        bounds
          ? {
              ...bounds,
              maxWidth: 'none',
              maxHeight: 'none',
              translate: 'none',
            }
          : undefined
      }
      className="flex flex-col gap-5 p-5 sm:p-8"
    >
      <DialogHeader>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <DialogTitle>{model.split(' · ')[0]} 평가 상세</DialogTitle>
            <DialogDescription>
              모의 평가 결과 · 실제 모델 성능 측정값이 아닙니다.
            </DialogDescription>
          </div>
          <Button variant="outline" onClick={onClose}>
            닫기
          </Button>
        </div>
      </DialogHeader>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pr-1">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          {metrics.map((m) => (
            <div key={m.name} className="rounded-xl bg-muted/60 p-4">
              <p className="text-xs text-muted-foreground">{m.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {m.direction} 좋음
              </p>
              <p
                className="mt-3 text-2xl font-bold tabular-nums"
                style={{ color: tone }}
              >
                {m.value}
                <span className="ml-1 text-xs font-normal">{m.unit}</span>
              </p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 rounded-lg bg-muted/40 p-4 text-xs text-muted-foreground">
          <span className="break-all">평가 파일 · {fileName}</span>
          <span>가드레일 · {guardrail ? 'ON' : 'OFF'}</span>
          <span>
            복합 하락폭·첫 글자 시간·포화 응답 시간은 낮을수록 차트가
            넓어집니다. 환산 기준은 시연용입니다.
          </span>
        </div>
        <section>
          <h3 className="mb-4 text-base font-semibold">
            세부 평가 · {details.length}개 항목
          </h3>
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {details.map((c) => (
              <div key={c.name} className="rounded-xl bg-muted/50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-sm font-semibold">{c.name}</dt>
                  <dd
                    className="m-0 text-sm font-semibold"
                    style={{ color: tone }}
                  >
                    {c.value}
                    <span className="ml-1 text-xs font-normal">{c.unit}</span>
                  </dd>
                </div>
                <p className="mt-2 min-h-10 text-xs leading-relaxed text-muted-foreground">
                  {c.name === '실패·타임아웃률' && c.value > 0
                    ? '요청 실패가 발생했어요. 실행 내역을 확인해 주세요.'
                    : ''}
                </p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-background">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${c.value}%`, background: tone }}
                  />
                </div>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <footer className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onClose}>
          닫기
        </Button>
        <Button onClick={onReport}>보고서 작성하기</Button>
      </footer>
    </DialogContent>
  );
}
