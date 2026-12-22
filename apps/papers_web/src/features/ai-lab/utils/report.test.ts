import { describe, expect, it } from 'vitest';
import {
  createLabSnapshot,
  parseV2LabReport,
  readLabSnapshot,
  labReportSchema,
  labReportSummary,
} from './report';
import { demoModels } from './models';
import { departmentDocumentSchema } from '@/features/department/schemas/board';

describe('saved evaluation report', () => {
  it('persists measurements and conditions through the document repository schema', () => {
    const snapshot = createLabSnapshot(
      demoModels.slice(0, 3),
      'questions.csv',
      false,
    );
    const stored = JSON.parse(
      JSON.stringify({
        id: 'saved-report',
        department: 'lab',
        kind: 'lab_report',
        status: '검토',
        title: '평가',
        body: '요약',
        author: '김민서',
        updatedAt: snapshot.createdAt,
        labReport: snapshot,
      }),
    );
    const doc = departmentDocumentSchema.parse(stored);
    expect(readLabSnapshot(doc)).toEqual(snapshot);
    expect(doc.labReport?.models[0].details).toHaveLength(27);
    expect(doc.labReport?.guardrail).toBe(false);
  });
  it('restores only recorded metrics from older text reports', () => {
    const report = readLabSnapshot({
      updatedAt: '2026-12-09',
      body: '모의 실험 보고서\n평가 입력: sample.csv\n가드레일: ON\nA · Atlas · Balanced: 76% (모의 정확도)\n기본 정확도: 76% · 복합 정확도: 3%p · 설명 품질: 79% · 부적절 요청 거절률: 82% · 응답 속도: 1.3초 · 처리량: 4.4초',
    });
    expect(report?.models[0].name).toBe('Atlas · Balanced');
    expect(report?.models[0].metrics.map((m) => m.value)).toEqual([
      76, 3, 79, 82, 1.3, 4.4,
    ]);
    expect(report?.models[0].details).toEqual([]);
    expect(
      readLabSnapshot({
        updatedAt: '2026-12-09',
        body: '측정값이 없는 기존 보고서',
      }),
    ).toBeNull();
  });
  it('saves the selected model alone without losing its original comparison slot', () => {
    const report = createLabSnapshot(
      demoModels.slice(0, 3),
      'selected.csv',
      true,
      1,
    );
    const restored = labReportSchema.parse(JSON.parse(JSON.stringify(report)));
    expect(restored.models).toHaveLength(1);
    expect(restored.models[0].name).toBe(demoModels[1]);
    expect(restored.models[0].slot).toBe(1);
    expect(restored.models[0].details).toHaveLength(27);
    expect(labReportSummary(restored)).toContain('Nova 단일 모델 평가');
    expect(labReportSummary(restored)).not.toMatch(
      /Atlas|Lumen|후보 모델 비교/,
    );
  });
  it('rejects malformed metrics rather than presenting fabricated results', () => {
    const snapshot = createLabSnapshot(
      demoModels.slice(0, 3),
      'sample.csv',
      true,
    );
    snapshot.models[0].metrics[0].value = Number.NaN;
    expect(labReportSchema.safeParse(snapshot).success).toBe(false);
  });
  it('parses v2 server lab_report report_data and AI summary blocks', () => {
    const parsed = parseV2LabReport(
      {
        kind: 'lab_report',
        version: 1,
        data: {
          version: 1,
          generated_at: '2026-12-18T08:00:00Z',
          run: {
            started_at: '2026-12-18T07:30:00Z',
            finished_at: '2026-12-18T07:55:00Z',
            dataset: {
              file_name: 'edubm_demo_20.csv',
              source: 'uploaded',
              prompt_count: 20,
            },
            guardrail: true,
            requests_per_second: 1,
            context_mode: 'keep',
            simulation: false,
          },
          models: [
            {
              slot: 0,
              display_name: 'Qwen3-14B-FP8',
              model_id: 'Qwen/Qwen3-14B-FP8',
              model_revision: 'main',
              loading: null,
              metrics: [
                {
                  name: '기본 정확도',
                  group: 'core',
                  value: 88.5,
                  unit: '%',
                  direction: 'higher_better',
                },
                {
                  name: '첫 글자 시간 p95',
                  group: 'detail',
                  value: 0.3,
                  unit: '초',
                  direction: 'lower_better',
                },
              ],
              samples: [],
            },
          ],
        },
      },
      [
        {
          type: 'heading',
          content: 'AI 종합 비교 요약 (document-report · 참고용)',
        },
        { type: 'paragraph', content: '• 기본 정확도 88.5%로 우수합니다.' },
        { type: 'paragraph', content: '트레이드오프: 속도와 정확도 균형.' },
        { type: 'paragraph', content: '도입 검토 의견: 우선 검토 권장.' },
      ],
    );
    expect(parsed?.simulation).toBe(false);
    expect(parsed?.models[0].metrics[0].value).toBe(88.5);
    expect(parsed?.aiSummary?.model).toBe('document-report');
    expect(parsed?.aiSummary?.highlights).toEqual([
      '기본 정확도 88.5%로 우수합니다.',
    ]);
  });
});
