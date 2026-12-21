import { labReportDataSchema } from '@papers/schemas';
import { z } from 'zod';
import { demoMetrics, demoMetricDetails } from './metrics';

const metric = z.object({
  name: z.string(),
  value: z.number().finite(),
  unit: z.string(),
});
const aiSummarySchema = z.object({
  model: z.string(),
  highlights: z.array(z.string()),
  tradeoffs: z.string(),
  recommendation: z.string(),
});
export const labReportSchema = z.object({
  version: z.literal(1),
  simulation: z.boolean(),
  fileName: z.string(),
  guardrail: z.boolean(),
  createdAt: z.string(),
  aiSummary: aiSummarySchema.optional(),
  models: z
    .array(
      z.object({
        name: z.string(),
        slot: z.number().int().min(0).max(2).optional(),
        metrics: z.array(metric).min(1).max(6),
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

function extractAiSummary(
  bodyBlocks: unknown,
): LabReport['aiSummary'] | undefined {
  if (!Array.isArray(bodyBlocks)) return undefined;
  const blocks = bodyBlocks as Array<{ type?: string; content?: unknown }>;
  const headerIdx = blocks.findIndex(
    (b) =>
      b.type === 'heading' &&
      typeof b.content === 'string' &&
      b.content.startsWith('AI 종합 비교 요약'),
  );
  if (headerIdx < 0) return undefined;
  const headerText = String(blocks[headerIdx].content);
  const modelMatch = headerText.match(/\(([^·)]+)/);
  const model = modelMatch ? modelMatch[1].trim() : 'document-report';
  const highlights: string[] = [];
  let tradeoffs = '';
  let recommendation = '';
  for (let i = headerIdx + 1; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === 'heading') break;
    if (b.type !== 'paragraph' || typeof b.content !== 'string') continue;
    const text = b.content.trim();
    if (text.startsWith('• ')) highlights.push(text.slice(2).trim());
    else if (text.startsWith('트레이드오프:'))
      tradeoffs = text.slice('트레이드오프:'.length).trim();
    else if (text.startsWith('도입 검토 의견:'))
      recommendation = text.slice('도입 검토 의견:'.length).trim();
  }
  if (!highlights.length && !tradeoffs && !recommendation) return undefined;
  return { model, highlights, tradeoffs, recommendation };
}

/** Document v2 서버의 lab_report report_data를 LabReportDocument 스냅샷으로 변환한다. */
export function parseV2LabReport(
  reportData: unknown,
  bodyBlocks?: unknown,
): LabReport | null {
  if (!reportData || typeof reportData !== 'object') return null;
  const env = reportData as { kind?: unknown; data?: unknown };
  if (env.kind !== 'lab_report') return null;
  const parsed = labReportDataSchema.safeParse(env.data);
  if (!parsed.success) return null;
  const d = parsed.data;
  return {
    version: 1,
    simulation: d.run.simulation,
    fileName: d.run.dataset.file_name,
    guardrail: d.run.guardrail,
    createdAt: d.generated_at,
    aiSummary: extractAiSummary(bodyBlocks),
    models: d.models.map((m) => ({
      name: m.display_name,
      slot: m.slot,
      metrics: m.metrics
        .filter((v) => v.group === 'core')
        .map(({ name, value, unit }) => ({ name, value, unit })),
      details: m.metrics
        .filter((v) => v.group === 'detail')
        .map(({ name, value, unit }) => ({ name, value, unit })),
    })),
  };
}
