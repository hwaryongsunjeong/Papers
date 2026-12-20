import type { LabReportEvent } from '@papers/schemas';
import { z } from 'zod';

const summarySchema = z.object({
  highlights: z.array(z.string().trim().min(1).max(200)).min(1).max(4),
  tradeoffs: z.string().trim().min(1).max(300),
  recommendation: z.string().trim().min(1).max(300),
});

export type LabReportSummary = z.infer<typeof summarySchema> & {
  model: string;
};

const MAX_BYTES = 32_768;
const TIMEOUT_MS = 25_000;

const SUMMARY_RESPONSE_SCHEMA = {
  type: 'json_schema',
  json_schema: {
    name: 'lab_report_summary',
    strict: true,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['highlights', 'tradeoffs', 'recommendation'],
      properties: {
        highlights: {
          type: 'array',
          minItems: 1,
          maxItems: 4,
          items: { type: 'string' },
        },
        tradeoffs: { type: 'string' },
        recommendation: { type: 'string' },
      },
    },
  },
};

function buildPromptInput(payload: LabReportEvent['payload']) {
  const d = payload.report_data;
  return {
    simulation: d.run.simulation,
    guardrail: d.run.guardrail,
    prompt_count: d.run.dataset.prompt_count,
    requests_per_second: d.run.requests_per_second,
    models: d.models.map((m) => ({
      slot: ['A', 'B', 'C'][m.slot] ?? String(m.slot),
      display_name: m.display_name,
      core_metrics: m.metrics
        .filter((v) => v.group === 'core')
        .map((v) => ({
          name: v.name,
          value: v.value,
          unit: v.unit,
          direction: v.direction ?? null,
        })),
      key_details: m.metrics
        .filter(
          (v) =>
            v.group === 'detail' &&
            (v.name.includes('첫 글자') ||
              v.name.includes('TPOT') ||
              v.name.includes('TPS') ||
              v.name.includes('실패') ||
              v.name.includes('오거절') ||
              v.name.includes('복합 하락폭') ||
              v.name.includes('가드레일 처리 시간')),
        )
        .map((v) => ({
          name: v.name,
          value: v.value,
          unit: v.unit,
        })),
    })),
  };
}

export async function generateLabReportSummary(
  payload: LabReportEvent['payload'],
  fetchFn: typeof fetch = fetch,
): Promise<LabReportSummary | null> {
  const endpoint = process.env.DOCUMENT_REPORT_GENERATOR_URL?.trim();
  const token = process.env.DOCUMENT_REPORT_GENERATOR_TOKEN?.trim();
  if (!endpoint || !token) return null;
  const model =
    process.env.DOCUMENT_REPORT_GENERATOR_MODEL?.trim() || 'document-report';

  const systemPrompt = [
    '너는 AI LAB 벤치마크 결과의 사실 기반 요약 작성기다.',
    '입력 JSON에 주어진 수치만 사용해 한국어 비교 총평을 JSON으로 작성한다.',
    '규칙:',
    '1. 입력에 없는 숫자를 만들거나 추정하지 않는다.',
    '2. 특정 모델을 근거 없이 편향 추천하지 않고, 지표별 강점과 트레이드오프를 객관적으로 정리한다.',
    '3. highlights는 2~3개의 짧은 문장(각 1줄), tradeoffs와 recommendation은 각 1~2문장으로 간결하게 쓴다.',
    '4. HTML, URL, 마크다운 기호는 쓰지 않는다.',
  ].join('\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchFn(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: controller.signal,
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 450,
        stream: false,
        response_format: SUMMARY_RESPONSE_SCHEMA,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: JSON.stringify(buildPromptInput(payload)),
          },
        ],
      }),
    });
    if (!res.ok) return null;
    const raw = await res.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_BYTES) return null;
    const body = JSON.parse(raw) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = body.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) return null;
    const parsed = summarySchema.safeParse(JSON.parse(content));
    if (!parsed.success) return null;
    return { ...parsed.data, model };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
