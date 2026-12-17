import { expect, it } from 'vitest';
import type { IdentityUser } from '@papers/schemas';
import {
  canCancelParentMail,
  maskParentEmail,
  parentMailCursor,
} from './service.js';
const id = '10000000-0000-4000-8000-000000000001';
const actor = {
  id,
  is_active: true,
  role: 'STAFF',
  department_key: 'service',
} as IdentityUser;
it('only allows requester/service lead to cancel before processing', () => {
  const job = { requested_by: id, status: 'queued' };
  expect(canCancelParentMail(actor, job)).toBe(true);
  expect(canCancelParentMail({ ...actor, id: 'other' }, job)).toBe(false);
  expect(
    canCancelParentMail({ ...actor, id: 'other', role: 'LEAD' }, job),
  ).toBe(true);
  for (const status of ['processing', 'sent', 'failed', 'blocked', 'cancelled'])
    expect(canCancelParentMail(actor, { ...job, status })).toBe(false);
  for (const user of [
    { ...actor, is_active: false },
    { ...actor, department_key: 'lab' as const },
    { ...actor, role: 'ADMIN' as const },
  ])
    expect(canCancelParentMail(user, job)).toBe(false);
  expect(maskParentEmail('parent@example.com')).toBe('p***@example.com');
});
it('binds list cursors to document and status filter', () => {
  const cursor = Buffer.from(
    JSON.stringify({
      scope: id,
      filter: 'queued',
      date: '2026-12-17T00:00:00.000Z',
      id,
    }),
  ).toString('base64url');
  expect(parentMailCursor(cursor, id, 'queued')?.id).toBe(id);
  expect(() => parentMailCursor(cursor, id, 'all')).toThrow();
  expect(() => parentMailCursor(cursor, 'other', 'queued')).toThrow();
  expect(() => parentMailCursor('invalid', id, 'queued')).toThrow();
});
