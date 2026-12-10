import { z } from 'zod';
import { demoMetrics, demoMetricDetails } from './metrics';

const metric = z.object({
  name: z.string(),
  value: z.number().finite(),
  unit: z.string(),
});
export const labReportSchema = z.object({
  version: z.literal(1),
  simulation: z.literal(true),
  fileName: z.string(),
  guardrail: z.boolean(),
  createdAt: z.string(),
  models: z
    .array(
      z.object({
        name: z.string(),
        slot: z.number().int().min(0).max(2).optional(),
        metrics: z.array(metric).length(6),
        details: z.array(metric),
      }),
    )
    .min(1)
    .max(3),
});
export type LabReport = z.infer<typeof labReportSchema>;
export function createLabSnapshot(
  models: string[],
  fileName: string,
  guardrail: boolean,
  selectedModel?: number,
): LabReport {
  return {
    version: 1,
    simulation: true,
    fileName,
    guardrail,
    createdAt: new Date().toISOString(),
    models: models
      .map((name, slot) => ({
        name,
        slot,
        metrics: demoMetrics(name).map(({ name, value, unit }) => ({
          name,
          value,
          unit,
        })),
        details: demoMetricDetails(name),
      }))
      .filter(
        (_, index) => selectedModel === undefined || index === selectedModel,
      ),
  };
}
export function labReportSummary(report: LabReport) {
  const accuracy = report.models
    .map((m) => m.metrics.find((v) => v.name === '기본 정확도')?.value)
    .filter((v): v is number => v !== undefined);
  if (report.models.length === 1) {
    const model = report.models[0];
    return `${model.name.split(' · ')[0]} 단일 모델 평가 · 기본 정확도 ${accuracy[0]}% · 가드레일 ${report.guardrail ? 'ON' : 'OFF'}. 교과별 정확도, 설명 품질, 안전성과 응답 시간을 확인하세요. (모의 평가)`;
  }
  return `${report.models.length}개 후보 모델 비교 · 기본 정확도 ${Math.min(...accuracy)}–${Math.max(...accuracy)}% · 가드레일 ${report.guardrail ? 'ON' : 'OFF'}. 교과별 정확도, 설명 품질, 안전성과 응답 시간을 함께 확인하세요. (모의 평가)`;
}
/** Older preview reports retain only the measurements actually present in their text. */
export function readLabSnapshot(doc: {
  labReport?: LabReport;
  body: string;
  updatedAt: string;
}): LabReport | null {
  if (doc.labReport) return doc.labReport;
  if (!doc.body.includes('모의')) return null;
  const parts = [
    ...doc.body.matchAll(
      /[ABC] · ([^\n]+?): (\d+)% \(모의 정확도\)\n([^\n]+)/g,
    ),
  ];
  if (!parts.length) return null;
  const models = parts.map((part) => ({
    name: part[1],
    details: [],
    metrics: [...part[3].matchAll(/([^:·]+):\s*([\d.]+)(%p|%|초)/g)].map(
      (m) => ({ name: m[1].trim(), value: Number(m[2]), unit: m[3] }),
    ),
  }));
  if (models.some((m) => m.metrics.length !== 6)) return null;
  return {
    version: 1,
    simulation: true,
    fileName: doc.body.match(/평가 입력: ([^\n]+)/)?.[1] ?? '',
    guardrail: doc.body.includes('가드레일: ON'),
    createdAt: doc.updatedAt,
    models,
  };
}
