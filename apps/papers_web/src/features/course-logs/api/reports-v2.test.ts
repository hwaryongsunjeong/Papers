import { afterEach, expect, it, vi } from 'vitest';
import { authSessionSchema } from '@papers/schemas';
import { openCourseReport, confirmCourseReport } from './reports-v2';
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
it('keeps generation pending beyond ordinary request timeout and exposes server busy response', async () => {
  vi.useFakeTimers();
  let signal: AbortSignal | undefined;
  const fetch = vi.fn((_url, init) => {
    signal = init.signal;
    return new Promise<Response>((resolve) =>
      setTimeout(
        () =>
          resolve(
            Response.json(
              {
                code: 'REPORT_GENERATOR_BUSY',
                message: '잠시 후 다시 시도해 주세요.',
                trace_id: 'test',
              },
              { status: 409 },
            ),
          ),
        20_000,
      ),
    );
  });
  vi.stubGlobal('fetch', fetch);
  const pending = expect(
    openCourseReport('track1', session),
  ).rejects.toMatchObject({ status: 409, code: 'REPORT_GENERATOR_BUSY' });
  await vi.advanceTimersByTimeAsync(16_000);
  expect(signal?.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(4_000);
  await pending;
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
