import { randomUUID } from 'node:crypto';
import type { LabReportEvent } from '@papers/schemas';
// Synthetic event matching repository.py _build_report_data and publisher.py envelope.
export function labFixture(): LabReportEvent {
  const time = '2026-12-17T01:00:00.000Z';
  return {
    event_id: randomUUID(),
    type: 'ailab.report.requested',
    version: 1,
    producer: 'ailab',
    occurred_at: time,
    traceparent: null,
    payload: {
      request_id: randomUUID(),
      lab_run_id: randomUUID(),
      scope: 'all',
      created_by: { id: randomUUID(), name: '검증 LAB 직원' },
      report_data: {
        version: 1,
        generated_at: time,
        author_name: '검증 LAB 직원',
        run: {
          started_at: time,
          finished_at: time,
          dataset: {
            file_name: 'fixture.csv',
            source: 'prepared',
            prompt_count: 3,
          },
          guardrail: true,
          requests_per_second: 1,
          context_mode: 'none',
          simulation: true,
        },
        models: ([0, 1, 2] as const).map((slot) => ({
          slot,
          display_name: '모델 ' + slot,
          model_id: 'model-' + slot,
          model_revision: 'revision',
          loading: { model_loading_sec: 1, warmup_sec: 0 },
          metrics: [
            {
              name: '정확도',
              group: 'core',
              value: 0.9,
              unit: 'ratio',
              direction: 'higher_better',
            },
          ],
          samples: [
            {
              prompt_no: 1,
              prompt: '테스트 질문',
              response: '테스트 답변',
              response_ms: 10,
              guardrail_result: 'passed',
              error_code: null,
              score: 0.9,
            },
          ],
        })),
      },
    },
  };
}
