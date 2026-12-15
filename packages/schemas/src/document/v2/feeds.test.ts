import { expect, it } from 'vitest';
import {
  createDocumentCommentRequestSchema,
  updateDocumentCommentRequestSchema,
  documentFeedQuerySchema,
  notificationsQuerySchema,
  documentRecordIdSchema,
  documentNotificationsResponseSchema,
} from './feeds';
it('bounds feed queries and parses false without truthiness coercion', () => {
  expect(documentFeedQuerySchema.parse({}).limit).toBe(20);
  for (const query of [
    { limit: 0 },
    { limit: 101 },
    { cursor: '' },
    { user_id: 'spoof' },
  ])
    expect(documentFeedQuerySchema.safeParse(query).success).toBe(false);
  expect(notificationsQuerySchema.parse({ unread: 'false' }).unread).toBe(
    false,
  );
  expect(notificationsQuerySchema.parse({ unread: 'true' }).unread).toBe(true);
  expect(notificationsQuerySchema.safeParse({ unread: 'yes' }).success).toBe(
    false,
  );
});
it('preserves bigint identifiers and requires an authoritative unread count', () => {
  expect(documentRecordIdSchema.parse('18446744073709551615')).toBe(
    '18446744073709551615',
  );
  expect(documentRecordIdSchema.safeParse(9007199254740992).success).toBe(
    false,
  );
  expect(
    documentNotificationsResponseSchema.safeParse({
      items: [],
      next_cursor: null,
    }).success,
  ).toBe(false);
});
it('trims comment text and rejects forged identity, role and parent changes', () => {
  expect(
    createDocumentCommentRequestSchema.parse({
      text: ' 댓글 ',
      parent_id: '9007199254740993',
    }),
  ).toEqual({ text: '댓글', parent_id: '9007199254740993' });
  for (const text of ['', '  ', 'a'.repeat(4001)])
    expect(createDocumentCommentRequestSchema.safeParse({ text }).success).toBe(
      false,
    );
  expect(
    createDocumentCommentRequestSchema.safeParse({
      text: '댓글',
      author_id: 'forged',
    }).success,
  ).toBe(false);
  expect(
    updateDocumentCommentRequestSchema.safeParse({
      text: '변경',
      parent_id: '1',
    }).success,
  ).toBe(false);
});
