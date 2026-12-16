import { expect, it } from 'vitest';
import {
  createImprovementSchema,
  updateImprovementSchema,
  deleteImprovementSchema,
  improvementsQuerySchema,
} from './improvements';
const body = {
  request_id: '10000000-0000-4000-8000-000000000001',
  action: ' 자막 수정 ',
  action_date: '2026-12-16',
  content_id: null,
  status: 'planned',
};
it('validates real dates, explicit status and bounded input without accepting author or effect claims', () => {
  expect(createImprovementSchema.parse(body).action).toBe('자막 수정');
  for (const patch of [
    { action: '' },
    { action: 'x'.repeat(2001) },
    { action_date: '2026-02-30' },
    { status: 'approved' },
    { author_user_id: 'someone' },
    { effect: [{ after: 99 }] },
    { content_id: '../../other' },
  ])
    expect(
      createImprovementSchema.safeParse({ ...body, ...patch }).success,
    ).toBe(false);
});
it('requires versions on update and deletion', () => {
  const { request_id: _, ...fields } = body;
  void _;
  expect(updateImprovementSchema.safeParse(fields).success).toBe(false);
  expect(
    updateImprovementSchema.safeParse({ ...fields, version: 1 }).success,
  ).toBe(true);
  for (const version of [0, -1, 1.5, '1'])
    expect(deleteImprovementSchema.safeParse({ version }).success).toBe(false);
});
it('bounds pagination and rejects unknown query fields', () => {
  expect(improvementsQuerySchema.parse({}).limit).toBe(20);
  for (const value of [
    { limit: 101 },
    { cursor: 'x'.repeat(501) },
    { user_id: 'someone' },
  ])
    expect(improvementsQuerySchema.safeParse(value).success).toBe(false);
});
