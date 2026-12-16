import 'reflect-metadata';
import { beforeEach, expect, it, vi } from 'vitest';
import type { Request } from 'express';
import type { IdentityUser } from '@papers/schemas';
import { rows, write, transaction } from '@papers/server';
import {
  CourseImprovements,
  canChangeImprovement,
  improvementCursor,
} from './service.js';
import type { IdentityV2 } from '../v2/identity.js';
import type { DocumentsV2 } from '../v2/documents.js';
vi.mock('@papers/server', async (orig) => ({
  ...(await orig<typeof import('@papers/server')>()),
  rows: vi.fn(),
  write: vi.fn(),
  transaction: vi.fn(),
}));
const user = {
  id: '10000000-0000-4000-8000-000000000001',
  name: '작성자',
  login_id: 'author@example.test',
  role: 'STAFF',
  department_key: 'service',
  is_active: true,
  must_change_password: false,
  created_at: '2026-01-01T00:00:00Z',
  version: 1,
} as const satisfies IdentityUser;
const session = vi.fn();
const db = {} as DocumentsV2['db'];
const service = new CourseImprovements(
  { session } as unknown as IdentityV2,
  { db } as DocumentsV2,
);
const req = {} as Request;
const ref = {
  entity_id: 'track1',
  revision: 1,
  payload: {
    kind: 'track',
    track_id: 'track1',
    title: '실제 강좌',
    category_id: 'math',
    category_name: '수학',
    difficulty: 'basic',
  },
};
beforeEach(() => {
  vi.clearAllMocks();
  session.mockResolvedValue(user);
  vi.mocked(transaction).mockImplementation(async (_db, fn) =>
    fn(db as unknown as Parameters<Parameters<typeof transaction>[1]>[0]),
  );
});
it('limits mutations to the author or service lead and rejects other departments/admin', async () => {
  expect(canChangeImprovement(user, user.id)).toBe(true);
  expect(canChangeImprovement(user, 'other')).toBe(false);
  expect(canChangeImprovement({ ...user, role: 'LEAD' }, 'other')).toBe(true);
  for (const actor of [
    { ...user, role: 'ADMIN', department_key: null },
    { ...user, department_key: 'lab' },
    { ...user, is_active: false },
  ]) {
    session.mockResolvedValue(actor);
    await expect(
      service.list(req, 'track1', { limit: 20 }),
    ).rejects.toMatchObject({ status: 403 });
  }
  expect(rows).not.toHaveBeenCalled();
});
it('rejects cursor reuse across courses and corrupt cursors', () => {
  const token = Buffer.from(
    JSON.stringify({ track: 'track1', date: '2026-12-16', id: user.id }),
  ).toString('base64url');
  expect(improvementCursor(token, 'track1')?.id).toBe(user.id);
  expect(() => improvementCursor(token, 'track2')).toThrow();
  expect(() => improvementCursor('invalid', 'track1')).toThrow();
});
it('rejects a lesson from a different course before writing', async () => {
  vi.mocked(rows)
    .mockResolvedValueOnce([ref])
    .mockResolvedValueOnce([
      {
        entity_id: 'video2',
        revision: 1,
        payload: {
          kind: 'content',
          content_id: 'video2',
          track_id: 'track2',
          section_id: null,
          content_type: 'video',
          title: '다른 강좌 영상',
          difficulty: 'basic',
          position: 1,
          duration_sec: 60,
        },
      },
    ]);
  await expect(
    service.create(req, 'track1', {
      request_id: user.id,
      action: '자막 수정',
      action_date: '2026-12-16',
      content_id: 'video2',
      status: 'planned',
    }),
  ).rejects.toMatchObject({ status: 400 });
  expect(write).not.toHaveBeenCalled();
});
it('locks the course-scoped row and rejects stale deletion without a write', async () => {
  vi.mocked(rows)
    .mockResolvedValueOnce([ref])
    .mockResolvedValueOnce([
      { id: user.id, track_id: 'track1', author_user_id: user.id, version: 2 },
    ]);
  await expect(service.change(req, 'track1', user.id, 1)).rejects.toMatchObject(
    { status: 409 },
  );
  expect(vi.mocked(rows).mock.calls[1].slice(1)).toEqual([
    'SELECT * FROM course_improvement WHERE id=? AND track_id=? AND deleted_at IS NULL FOR UPDATE',
    [user.id, 'track1'],
  ]);
  expect(write).not.toHaveBeenCalled();
});
it('cannot mutate another course through a valid record ID', async () => {
  vi.mocked(rows).mockResolvedValueOnce([ref]).mockResolvedValueOnce([]);
  await expect(service.change(req, 'track1', user.id, 1)).rejects.toMatchObject(
    { status: 404 },
  );
  expect(write).not.toHaveBeenCalled();
});
