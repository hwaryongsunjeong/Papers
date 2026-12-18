import { it, expect } from 'vitest';
import {
  courseReportDraftRequestSchema,
  courseReportJobSchema,
  courseReportSentencesSchema,
} from './course-reports';
it('accepts only server-resolved draft selectors, not client metrics/text', () => {
  expect(courseReportDraftRequestSchema.parse({ track_id: 't1' }).period).toBe(
    'd30',
  );
  expect(
    courseReportDraftRequestSchema.safeParse({
      track_id: 't1',
      report_data: {},
    }).success,
  ).toBe(false);
  expect(
    courseReportDraftRequestSchema.safeParse({ track_id: 't1', period: 'all' })
      .success,
  ).toBe(false);
});
it('bounds generated text and rejects extra factual fields', () => {
  expect(
    courseReportSentencesSchema.safeParse({
      insights: [
        {
          evidence_id: 'completion',
          hypothesis: '가설',
          suggestion: '검토',
          completion_rate: 100,
        },
      ],
    }).success,
  ).toBe(false);
  expect(
    courseReportSentencesSchema.safeParse({
      insights: [
        {
          evidence_id: 'completion',
          hypothesis: 'x'.repeat(501),
          suggestion: '검토',
        },
      ],
    }).success,
  ).toBe(false);
});

it('keeps job state payloads separate and rejects internal fields', () => {
  const job_id = '3c6ce5b2-849e-4df0-950c-02ab16241627';
  for (const status of ['queued', 'running']) {
    expect(courseReportJobSchema.safeParse({ job_id, status }).success).toBe(
      true,
    );
    expect(
      courseReportJobSchema.safeParse({ job_id, status, snapshot: {} }).success,
    ).toBe(false);
  }
  for (const status of ['ready', 'failed', 'confirmed']) {
    expect(courseReportJobSchema.safeParse({ job_id, status }).success).toBe(
      false,
    );
  }
});
