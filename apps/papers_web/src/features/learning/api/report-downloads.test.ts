import { afterEach, expect, it, vi } from 'vitest';
import { authSessionSchema } from '@papers/schemas';
import { generateLearningReport } from './reports-v2';
import { activityLimit, readLearningCsv, readLearningRows } from './log-csv-v2';
import {
  createDocumentExport,
  readDocumentExport,
  readExportDownload,
} from '@/features/documents/api/exports-v2';
const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const request_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const session = authSessionSchema.parse({
  user: {
    id,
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
const range = {
  from: '2026-12-01T00:00:00.000Z',
  to: '2026-12-17T00:00:00.000Z',
  user_id: 'u1',
};
const row = {
  log_id: id,
  event_time: range.from,
  user_id: 'u1',
  content_id: 'c1',
  event_name: 'quiz_submit',
  progress_status: 100,
  score: 0,
  schema_version: '1.0',
  batch_id: '=1+1',
  device_os: 'Windows',
  content_type: 'quiz',
  track_id: 't1',
};
afterEach(() => vi.unstubAllGlobals());
it('sends only selection and stable request ID with v2 authentication; validates generated document receipt', async () => {
  const fetch = vi.fn().mockImplementation(async () =>
    Response.json({
      document_id: id,
      kind: 'lms_parent',
      status: 'confirmed',
      version: 1,
    }),
  );
  vi.stubGlobal('fetch', fetch);
  const input = {
    kind: 'lms_parent' as const,
    period: 'd7' as const,
    user_id: 'u1',
    request_id,
  };
  await generateLearningReport(input, session);
  await generateLearningReport(input, session);
  expect(fetch.mock.calls[0][0]).toContain('/v2/reports/learning');
  expect(fetch.mock.calls[0][1]).toMatchObject({
    method: 'POST',
    credentials: 'include',
    headers: { 'X-CSRF-Token': session.csrf_token },
  });
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual(input);
  expect(fetch.mock.calls[1][1].body).toBe(fetch.mock.calls[0][1].body);
  expect(() =>
    generateLearningReport({ ...input, user_id: '' }, session),
  ).toThrow();
});
it('uses cursor pages, deduplicates logs, preserves zero/null and escapes spreadsheet formulas', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ items: [row], next_cursor: 'page2' }),
    )
    .mockResolvedValueOnce(
      Response.json({
        items: [row, { ...row, log_id: request_id, score: null }],
        next_cursor: null,
      }),
    );
  vi.stubGlobal('fetch', fetch);
  const result = await readLearningCsv(range);
  expect(result.count).toBe(2);
  expect(result.csv.startsWith('\uFEFFlog_id,event_time')).toBe(true);
  expect(result.csv).toContain("100,0,1.0,'=1+1");
  expect(result.csv).toContain("100,,1.0,'=1+1");
  expect(fetch.mock.calls[1][0]).toContain('cursor=page2');
  expect(fetch.mock.calls[1][0]).toContain('user_id=u1');
});
it('does not return partial CSV on page failure or repeated cursor', async () => {
  const fetch = vi
    .fn()
    .mockImplementation(async () =>
      Response.json({ items: [row], next_cursor: 'same' }),
    );
  vi.stubGlobal('fetch', fetch);
  await expect(readLearningCsv(range)).rejects.toThrow('다시 시도');
  fetch
    .mockReset()
    .mockResolvedValueOnce(Response.json({ items: [row], next_cursor: 'next' }))
    .mockRejectedValueOnce(new Error('offline'));
  await expect(readLearningCsv(range)).rejects.toMatchObject({
    code: 'NETWORK_ERROR',
  });
});
it('creates a version-bound export, polls status and rejects non-HTTPS download URLs', async () => {
  const job = {
    id,
    document_id: id,
    source_version: 2,
    format: 'pdf',
    created_at: range.from,
    expires_at: range.to,
    status: 'queued',
  };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(job))
    .mockResolvedValueOnce(
      Response.json({ ...job, status: 'ready', size_bytes: 123 }),
    )
    .mockResolvedValueOnce(
      Response.json({
        url: 'javascript:alert(1)',
        expires_at: range.to,
        filename: `document-${id}.pdf`,
        content_type: 'application/pdf',
        size_bytes: 123,
      }),
    );
  vi.stubGlobal('fetch', fetch);
  expect(
    (
      await createDocumentExport(
        id,
        { request_id, format: 'pdf', expected_version: 2 },
        session,
      )
    ).status,
  ).toBe('queued');
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    request_id,
    format: 'pdf',
    expected_version: 2,
  });
  expect((await readDocumentExport(id)).status).toBe('ready');
  await expect(readExportDownload(id)).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
});

it.each([
  [401, 'AUTH_REQUIRED'],
  [409, 'EXPORT_SOURCE_CHANGED'],
  [410, 'EXPORT_EXPIRED'],
])('keeps download failures actionable (%s)', async (status, code) => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        Response.json(
          { code, message: '파일을 다시 확인해 주세요.', trace_id: 'test' },
          { status },
        ),
      ),
  );
  await expect(readExportDownload(id)).rejects.toMatchObject({ status, code });
});

it('cancels CSV pagination without returning partial rows', async () => {
  const abort = new AbortController();
  const fetch = vi.fn().mockImplementation(async () => {
    abort.abort();
    throw new DOMException('Aborted', 'AbortError');
  });
  vi.stubGlobal('fetch', fetch);
  await expect(readLearningCsv(range, abort.signal)).rejects.toMatchObject({
    name: 'AbortError',
  });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('활동 분석 한도에서 다음 페이지가 있으면 일부 합계를 표시하지 않는다', async () => {
  let page = 0;
  const fetch = vi
    .fn()
    .mockImplementation(async () =>
      Response.json({ items: [row], next_cursor: 'page' + ++page }),
    );
  vi.stubGlobal('fetch', fetch);
  await expect(
    readLearningRows(range, undefined, activityLimit),
  ).rejects.toThrow(RangeError);
  expect(fetch).toHaveBeenCalledTimes(activityLimit / 100);
});
