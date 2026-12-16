import { expect, it } from 'vitest';
import {
  workNoteItemParamsSchema,
  workNoteChecklistSchema,
  setWorkNoteCheckSchema,
} from './work-notes';
it('rejects unknown notes, items and client-selected owners', () => {
  expect(
    workNoteItemParamsSchema.safeParse({
      slug: 'weekly-report',
      item_id: 'scope',
    }).success,
  ).toBe(true);
  for (const params of [
    { slug: 'unknown', item_id: 'scope' },
    { slug: 'weekly-report', item_id: 'conditions' },
    { slug: 'weekly-report', item_id: '0' },
  ])
    expect(workNoteItemParamsSchema.safeParse(params).success).toBe(false);
  expect(setWorkNoteCheckSchema.safeParse({ checked: 'true' }).success).toBe(
    false,
  );
  expect(
    setWorkNoteCheckSchema.safeParse({ checked: true, user_id: 'another' })
      .success,
  ).toBe(false);
});
it('rejects duplicate or cross-guide checks and allows an empty personal checklist', () => {
  expect(
    workNoteChecklistSchema.parse({
      slug: 'reading-reports',
      checked_item_ids: [],
    }),
  ).toEqual({ slug: 'reading-reports', checked_item_ids: [] });
  for (const checked_item_ids of [['scope', 'scope'], ['conditions']])
    expect(
      workNoteChecklistSchema.safeParse({
        slug: 'weekly-report',
        checked_item_ids,
      }).success,
    ).toBe(false);
});
