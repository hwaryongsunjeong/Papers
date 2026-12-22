import { describe, expect, it } from 'vitest';
import {
  automaticReportRequestSchema,
  automaticReportStatusSchema,
  generateLearningReportRequestSchema,
} from './reports';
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

it('limits automatic jobs to server-generated reports and terminal receipts', () => {
  for (const fields of [
    { kind: 'lms_course', track_id: 't1' },
    { kind: 'lms_summary' },
    { kind: 'lms_parent', user_id: 'u1' },
  ]) {
    const request = { request_id, ...fields };
    expect(automaticReportRequestSchema.parse(request).period).toBe('d30');
    expect(
      automaticReportRequestSchema.safeParse({ ...request, report_data: {} })
        .success,
    ).toBe(false);
  }
  for (const kind of ['general', 'lab_report', 'lms_parent', 'lms_course'])
    expect(
      automaticReportRequestSchema.safeParse({ request_id, kind }).success,
    ).toBe(false);
  const job = { request_id, kind: 'lms_summary' };
  expect(
    automaticReportStatusSchema.safeParse({
      ...job,
      status: 'completed',
      document_id: request_id,
    }).success,
  ).toBe(true);
  expect(
    automaticReportStatusSchema.safeParse({ ...job, status: 'completed' })
      .success,
  ).toBe(false);
  expect(
    automaticReportStatusSchema.safeParse({ ...job, status: 'confirmed' })
      .success,
  ).toBe(false);
  expect(
    automaticReportStatusSchema.safeParse({
      ...job,
      status: 'running',
      document_id: request_id,
    }).success,
  ).toBe(false);
  expect(
    automaticReportStatusSchema.safeParse({ ...job, status: 'failed' }).success,
  ).toBe(false);
});
