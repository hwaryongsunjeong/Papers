import {
  createAutomaticReport,
  ReportJobFailed,
} from '@/features/documents/api/automatic-reports';
import { afterEach, expect, it, vi } from 'vitest';
import { authSessionSchema } from '@papers/schemas';
import {
  openCourseReport,
  readCourseReportJob,
  confirmCourseReport,
} from './reports-v2';
const session = authSessionSchema.parse({
  user: {
    id: 'fe1d9080-4b4d-47ea-a38b-cea6a038f628',
    login_id: 'staff@example.com',
    name: '직원',
    role: 'STAFF',
    department_key: 'service',
    is_active: true,
    must_change_password: false,
    created_at: '2026-12-15T00:00:00.000Z',
    version: 1,
  },
  csrf_token: 'a'.repeat(43),
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it('enqueues once and reads progress without repeating the PUT', async () => {
  const id = session.user.id;
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ job_id: id, status: 'queued' }, { status: 202 }),
    )
    .mockResolvedValueOnce(Response.json({ job_id: id, status: 'running' }));
  vi.stubGlobal('fetch', fetch);
  const job = await openCourseReport('track1', session);
  expect(job.status).toBe('queued');
  expect((await readCourseReportJob(job.job_id)).status).toBe('running');
  expect(fetch.mock.calls.map(([, init]) => init.method)).toEqual([
    'PUT',
    'GET',
  ]);
  expect(fetch.mock.calls[1][0]).toContain('course-report-drafts/' + id);
  expect(fetch.mock.calls[0][1].headers['X-CSRF-Token']).toBe(
    session.csrf_token,
  );
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    track_id: 'track1',
    period: 'd30',
  });
});
it('rejects invalid draft IDs before confirmation and preserves expired draft errors', async () => {
  const fetch = vi.fn().mockResolvedValue(
    Response.json(
      {
        code: 'DRAFT_EXPIRED',
        message: '초안이 만료되었습니다.',
        trace_id: 'test',
      },
      { status: 410 },
    ),
  );
  vi.stubGlobal('fetch', fetch);
  expect(() => confirmCourseReport('invalid', session)).toThrow();
  expect(fetch).not.toHaveBeenCalled();
  await expect(
    confirmCourseReport(session.user.id, session),
  ).rejects.toMatchObject({ code: 'DRAFT_EXPIRED', status: 410 });
});

it('rejects a response for another job and propagates queue pressure', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        job_id: 'a79be571-563e-4702-88bd-61a493167fa0',
        status: 'running',
      }),
    )
    .mockResolvedValueOnce(
      Response.json(
        {
          code: 'REPORT_QUEUE_FULL',
          message: '잠시 후 다시 시도해 주세요.',
          trace_id: 'test',
        },
        { status: 429 },
      ),
    );
  vi.stubGlobal('fetch', fetch);
  await expect(readCourseReportJob(session.user.id)).rejects.toThrow(
    '응답이 다릅니다',
  );
  await expect(openCourseReport('track1', session)).rejects.toMatchObject({
    status: 429,
    code: 'REPORT_QUEUE_FULL',
  });
});

it('submits once and observes server confirmation without a second write', async () => {
  vi.useFakeTimers();
  const input = {
    kind: 'lms_course' as const,
    period: 'd30' as const,
    track_id: 'track1',
    request_id: session.user.id,
  };
  const receipt = { kind: input.kind, request_id: input.request_id };
  const confirmed = {
    ...receipt,
    status: 'confirmed',
    document_id: '11111111-1111-4111-8111-111111111111',
  };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ ...receipt, status: 'queued' }, { status: 202 }),
    )
    .mockResolvedValueOnce(Response.json({ ...receipt, status: 'running' }))
    .mockResolvedValueOnce(Response.json(confirmed));
  vi.stubGlobal('fetch', fetch);
  const result = createAutomaticReport(input, session);
  await vi.advanceTimersByTimeAsync(4100);
  await expect(result).resolves.toEqual(confirmed);
  expect(fetch.mock.calls.map(([, options]) => options.method)).toEqual([
    'POST',
    'GET',
    'GET',
  ]);
  expect(fetch.mock.calls[1][0]).toContain(
    '/v2/reports/jobs/' + input.request_id,
  );
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(input);
});

it('rejects another receipt and distinguishes terminal failure from network errors', async () => {
  const input = {
    kind: 'lms_summary' as const,
    period: 'd30' as const,
    request_id: session.user.id,
  };
  const failed = {
    kind: input.kind,
    request_id: input.request_id,
    status: 'failed',
    error_code: 'FORBIDDEN',
  };
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ ...failed, kind: 'lms_parent' }))
      .mockResolvedValueOnce(Response.json(failed)),
  );
  await expect(createAutomaticReport(input, session)).rejects.toThrow(
    '요청한 보고서와 응답이 다릅니다.',
  );
  await expect(createAutomaticReport(input, session)).rejects.toBeInstanceOf(
    ReportJobFailed,
  );
});
