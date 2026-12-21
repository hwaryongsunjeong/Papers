import { afterEach, expect, it, vi } from 'vitest';
import { options, recover } from './recover.js';
const base = 'http://lms.internal:4031',
  token = 't'.repeat(32);
afterEach(() => {
  vi.unstubAllGlobals();
});
it('requires explicit writes and valid bounded options', () => {
  expect(options([]).apply).toBe(false);
  expect(options(['--', '--apply']).apply).toBe(true);
  for (const args of [
    ['--apply', '--dry-run'],
    ['--limit', '501'],
    ['--scope', 'other'],
    ['--after', 'today'],
    ['--apply=false'],
  ])
    expect(() => options(args)).toThrow();
});
it('does not follow redirects or send credentials to invalid URLs', async () => {
  const request = vi.fn().mockResolvedValue(new Response('', { status: 401 }));
  vi.stubGlobal('fetch', request);
  await expect(recover('file:///tmp', token, options([]))).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
  await expect(recover(base, token, options([]))).rejects.toThrow(
    'LMS_HTTP_401',
  );
  expect(request.mock.calls[0][1].redirect).toBe('error');
});
it('fails closed on missing playback detail before writing the log', async () => {
  const target = { reference: vi.fn(), log: vi.fn() };
  const time = '2026-12-18T00:00:00.000Z';
  const log = {
    log_id: '11111111-1111-4111-8111-111111111111',
    user_id: 'learner01',
    event_time: time,
    received_at: time,
    content_id: 'v1',
    track_id: 't1',
    event_name: 'video_start',
    content_type: 'video',
    device_os: 'Linux',
    schema_version: '1.0',
    batch_id: null,
    progress_status: 0,
    score: null,
  };
  vi.stubGlobal('fetch', async () =>
    Response.json({ items: [{ log, detail: null }], next_cursor: null }),
  );
  await expect(
    recover(base, token, options(['--scope', 'logs', '--apply']), target),
  ).rejects.toThrow('INCOMPLETE_DETAIL');
  expect(target.log).not.toHaveBeenCalled();
});
