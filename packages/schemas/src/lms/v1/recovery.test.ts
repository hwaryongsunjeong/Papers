import { expect, it } from 'vitest';
import {
  logRecoveryQuerySchema,
  referenceRecoveryPageSchema,
  referenceRecoveryQuerySchema,
} from './recovery';

it('bounds recovery requests and parses false without boolean coercion', () => {
  expect(logRecoveryQuerySchema.parse({})).toEqual({
    include_detail: true,
    limit: 100,
  });
  expect(
    logRecoveryQuerySchema.parse({ include_detail: 'false', limit: '1000' }),
  ).toEqual({ include_detail: false, limit: 1000 });
  for (const query of [
    { after: 'yesterday' },
    { include_detail: '0' },
    { limit: '1.2' },
    { limit: '1001' },
    { limit: ['1', '2'] },
    { unsafe: 'yes' },
  ])
    expect(logRecoveryQuerySchema.safeParse(query).success).toBe(false);
  expect(
    referenceRecoveryQuerySchema.parse({ entity: 'learner' }).entity,
  ).toEqual(['learner']);
  expect(referenceRecoveryQuerySchema.safeParse({ limit: '501' }).success).toBe(
    false,
  );
});
it('preserves deletion revisions and rejects learner deletion', () => {
  const removed = {
    kind: 'track',
    entity_id: 'track1',
    revision: 2,
    removed_at: '2026-12-18T00:00:00.000Z',
  };
  const page = { items: [removed], next_cursor: null };
  expect(referenceRecoveryPageSchema.parse(page)).toEqual(page);
  expect(
    referenceRecoveryPageSchema.safeParse({
      ...page,
      items: [{ ...removed, kind: 'learner' }],
    }).success,
  ).toBe(false);
});
