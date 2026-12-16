import { describe, expect, it } from 'vitest';
import { generateLearningReportRequestSchema } from './reports';
const request_id = '8f21f3b6-1683-46d0-9dfd-3953a501eeed';
describe('learning report generation contract', () => {
  it('requires a learner for parent reports and defaults summary period', () => {
    expect(
      generateLearningReportRequestSchema.parse({
        request_id,
        kind: 'lms_summary',
      }).period,
    ).toBe('d30');
    expect(
      generateLearningReportRequestSchema.safeParse({
        request_id,
        kind: 'lms_parent',
      }).success,
    ).toBe(false);
    expect(
      generateLearningReportRequestSchema.parse({
        request_id,
        kind: 'lms_parent',
        user_id: 'u1',
        period: 'd7',
      }).user_id,
    ).toBe('u1');
  });
  it('rejects client-authored metrics, unsupported report kinds and malformed keys', () => {
    for (const extra of [
      { kind: 'lab_report' },
      { kind: 'lms_course' },
      { score: 100 },
      { request_id: 'bad' },
      { period: 'all' },
      { status: 'confirmed' },
      { user_id: '' },
    ]) {
      expect(
        generateLearningReportRequestSchema.safeParse({
          request_id,
          kind: 'lms_summary',
          ...extra,
        }).success,
      ).toBe(false);
    }
  });
});
