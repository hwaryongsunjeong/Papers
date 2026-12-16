import { expect, it } from 'vitest';
import { updateProfileRequestSchema } from './profile';
it('accepts partial changes, trims values and permits clearing the contact email', () => {
  expect(
    updateProfileRequestSchema.parse({
      display_name: ' 이름 ',
      contact_email: null,
    }),
  ).toEqual({ display_name: '이름', contact_email: null });
  expect(updateProfileRequestSchema.parse({ intro: '' })).toEqual({
    intro: '',
  });
});
it('rejects invalid lengths, email and account ownership or role changes', () => {
  for (const value of [
    { display_name: ' ' },
    { display_name: '가'.repeat(41) },
    { intro: '가'.repeat(161) },
    { contact_email: 'bad' },
    { contact_email: '' },
    { role: 'ADMIN' },
    { user_id: 'someone' },
    { name: '관리자 계정 이름' },
    { login_id: 'a@example.com' },
  ])
    expect(updateProfileRequestSchema.safeParse(value).success).toBe(false);
});
