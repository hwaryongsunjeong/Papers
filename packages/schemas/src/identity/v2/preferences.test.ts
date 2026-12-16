import { expect, it } from 'vitest';
import { notificationPreferencesSchema } from './preferences';
it('requires all boolean settings and rejects ownership or string coercion', () => {
  expect(
    notificationPreferencesSchema.parse({
      comments: false,
      review: true,
      summary: false,
    }).comments,
  ).toBe(false);
  for (const value of [
    { comments: false },
    { comments: 'false', review: true, summary: false },
    { comments: true, review: true, summary: false, user_id: 'other' },
  ])
    expect(notificationPreferencesSchema.safeParse(value).success).toBe(false);
});
