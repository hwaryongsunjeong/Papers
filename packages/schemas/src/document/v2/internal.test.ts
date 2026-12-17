import { expect, it } from 'vitest';
import {
  indexDocumentsQuerySchema,
  readableDocumentsRequestSchema,
  omokiAccessRequestSchema,
} from './internal';
const id = 'b42c771a-3853-4a74-92cb-b3848b4cbf97';
it('parses false exactly and supports the indexer alias without conflicting filters', () => {
  expect(
    indexDocumentsQuerySchema.parse({ includeDeleted: 'false' }).includeDeleted,
  ).toBe(false);
  for (const input of [
    { include_deleted: 'yes' },
    { include_deleted: 'true', includeDeleted: 'false' },
    { limit: 501 },
    { limit: ['1', '2'] },
  ])
    expect(indexDocumentsQuerySchema.safeParse(input).success).toBe(false);
});
it('bounds batches and rejects forged/unknown subject fields', () => {
  const body = {
    user: { id, role: 'STAFF', department_key: 'service' },
    document_ids: [id],
  };
  expect(readableDocumentsRequestSchema.safeParse(body).success).toBe(true);
  expect(
    readableDocumentsRequestSchema.safeParse({
      ...body,
      document_ids: Array(51).fill(id),
    }).success,
  ).toBe(false);
  expect(
    readableDocumentsRequestSchema.safeParse({
      ...body,
      user: { ...body.user, is_admin: true },
    }).success,
  ).toBe(false);
  expect(
    omokiAccessRequestSchema.safeParse({
      auth: { request_id: 'test', user_id: id, role: 'ADMIN' },
      document_ids: [id],
    }).success,
  ).toBe(false);
});
