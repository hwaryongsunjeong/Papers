import { documentBodySchema, type LabReportEvent } from '@papers/schemas';
import type { LabReportSummary } from './summary.js';

export function renderLabReport(
  payload: LabReportEvent['payload'],
  summary?: LabReportSummary | null,
) {
  const d = payload.report_data;
  const p = (content: string) => ({ type: 'paragraph', content });
  const h = (content: string) => ({
    type: 'heading',
    props: { level: 2 },
    content,
  });
  const table = (cells: string[][]) => ({
    type: 'table',
    content: { type: 'tableContent', rows: cells.map((cells) => ({ cells })) },
  });
  return documentBodySchema.parse([
    h('AI LAB 평가 보고서'),
    p(`평가: ${d.run.started_at} ~ ${d.run.finished_at}`),
    p(
      `데이터셋: ${d.run.dataset.file_name} / ${d.run.dataset.prompt_count}개 프롬프트`,
    ),
    p(
      `모의 평가: ${d.run.simulation ? '예' : '아니오'} / 가드레일: ${d.run.guardrail ? '사용' : '미사용'} / 요청 속도: ${d.run.requests_per_second}/초 / 맥락: ${d.run.context_mode}`,
    ),
    ...(summary
      ? [
          h(`AI 종합 비교 요약 (${summary.model} · 참고용)`),
          ...summary.highlights.map((line) => p(`• ${line}`)),
          p(`트레이드오프: ${summary.tradeoffs}`),
          p(`도입 검토 의견: ${summary.recommendation}`),
        ]
      : []),
    ...d.models.flatMap((m) => [
      h(`모델 ${['A', 'B', 'C'][m.slot]}: ${m.display_name}`),
      p(`모델 ID: ${m.model_id} / 리비전: ${m.model_revision}`),
      ...(m.loading
        ? [
            p(
              `모델 로딩: ${m.loading.model_loading_sec}초 / 워밍업: ${m.loading.warmup_sec}초`,
            ),
          ]
        : []),
      table([
        ['지표', '구분', '값', '단위', '해석 방향'],
        ...m.metrics.map((v) => [
          v.name,
          v.group,
          String(v.value),
          v.unit,
          v.direction ?? '정의 없음',
        ]),
      ]),
      ...m.samples.flatMap((s) => [
        h(`예시 ${s.prompt_no}`),
        p(`질문: ${s.prompt}`),
        p(`응답: ${s.response}`),
        p(
          `응답 시간: ${s.response_ms}ms / 가드레일: ${s.guardrail_result ?? '없음'} / 오류: ${s.error_code ?? '없음'} / 점수: ${s.score ?? '없음'}`,
        ),
      ]),
    ]),
  ]);
}
