import 'reflect-metadata';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import type { Request } from 'express';
import { rows, write } from '@papers/server';
import { IdentityV2 } from './identity.js';
import type { DocumentsV2 } from './documents.js';
import { WorkNotesV2, WorkNotesController } from './work-notes.js';
vi.mock('@papers/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@papers/server')>()),
  rows: vi.fn(),
  write: vi.fn(),
}));
const user = {
  id: '10000000-0000-4000-8000-000000000001',
  login_id: 'staff@example.test',
  name: '직원',
  role: 'STAFF',
  department_key: 'service',
  is_active: true,
  must_change_password: false,
  created_at: '2026-12-01T00:00:00Z',
  version: 1,
};
const csrf = 'x'.repeat(32);
const service = new WorkNotesV2(new IdentityV2(), { db: {} } as DocumentsV2);
const controller = new WorkNotesController(service);
const request = (
  method = 'GET',
  token = csrf,
  origin = 'http://localhost:3000',
) =>
  ({
    method,
    headers: { cookie: 'test=session' },
    get: (key: string) => (key === 'origin' ? origin : token),
  }) as unknown as Request;
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('WEB_ORIGIN', 'http://localhost:3000');
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockImplementation(
        async () => new Response(JSON.stringify({ user, csrf_token: csrf })),
      ),
  );
  vi.mocked(rows).mockResolvedValue([]);
  vi.mocked(write).mockResolvedValue({} as Awaited<ReturnType<typeof write>>);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it('always scopes reads to the current user and keeps catalogue order', async () => {
  vi.mocked(rows).mockResolvedValue([
    { item_id: 'facts' },
    { item_id: 'scope' },
    { item_id: 'retired-item' },
  ]);
  expect(await controller.get(request(), 'weekly-report')).toEqual({
    slug: 'weekly-report',
    checked_item_ids: ['scope', 'facts'],
  });
  expect(vi.mocked(rows).mock.calls[0].slice(1)).toEqual([
    'SELECT item_id FROM work_note_check WHERE user_id=? AND note_slug=?',
    [user.id, 'weekly-report'],
  ]);
});
it('writes one explicit item and resets only the current user and guide', async () => {
  await controller.set(
    request('PUT'),
    { slug: 'weekly-report', item_id: 'scope' },
    { checked: true },
  );
  expect(vi.mocked(write).mock.calls[0][1]).toContain('ON DUPLICATE KEY');
  expect(vi.mocked(write).mock.calls[0][2]).toEqual([
    user.id,
    'weekly-report',
    'scope',
  ]);
  await controller.set(
    request('PUT'),
    { slug: 'weekly-report', item_id: 'scope' },
    { checked: false },
  );
  expect(vi.mocked(write).mock.calls[1][1]).toContain(
    'WHERE user_id=? AND note_slug=? AND item_id=?',
  );
  await controller.reset(request('DELETE'), 'weekly-report');
  expect(vi.mocked(write).mock.calls[2].slice(1)).toEqual([
    'DELETE FROM work_note_check WHERE user_id=? AND note_slug=?',
    [user.id, 'weekly-report'],
  ]);
});
it('rejects malformed input before SQL', () => {
  expect(() =>
    controller.set(
      request('PUT'),
      { slug: 'weekly-report', item_id: 'conditions' },
      { checked: true },
    ),
  ).toThrow();
  expect(() =>
    controller.set(
      request('PUT'),
      { slug: 'weekly-report', item_id: 'scope' },
      { checked: true, user_id: 'someone' },
    ),
  ).toThrow();
  expect(write).not.toHaveBeenCalled();
});
it('rejects missing CSRF and wrong origins without writing', async () => {
  await expect(
    controller.set(
      request('PUT', 'wrong'),
      { slug: 'weekly-report', item_id: 'scope' },
      { checked: true },
    ),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    controller.reset(
      request('DELETE', csrf, 'https://other.test'),
      'weekly-report',
    ),
  ).rejects.toMatchObject({ status: 403 });
  expect(write).not.toHaveBeenCalled();
});
it('fails closed for inactive accounts, anonymous sessions and Identity outages', async () => {
  for (const response of [
    new Response(
      JSON.stringify({ user: { ...user, is_active: false }, csrf_token: csrf }),
    ),
    new Response('', { status: 401 }),
    new Response('', { status: 503 }),
  ]) {
    vi.mocked(fetch).mockResolvedValueOnce(response);
    await expect(controller.get(request(), 'weekly-report')).rejects.toThrow();
  }
  expect(rows).not.toHaveBeenCalled();
});
it('allows the administrator to store only their own personal check', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        user: { ...user, role: 'ADMIN', department_key: null },
        csrf_token: csrf,
      }),
    ),
  );
  await controller.set(
    request('PUT'),
    { slug: 'reading-reports', item_id: 'scope' },
    { checked: true },
  );
  expect(vi.mocked(write).mock.calls[0][2]).toEqual([
    user.id,
    'reading-reports',
    'scope',
  ]);
});
