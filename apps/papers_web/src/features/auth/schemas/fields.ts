import { z } from 'zod';

// Preserve the existing product rules and Korean messages at the form boundary.
export const emailField = z
  .string()
  .trim()
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, '이메일 주소를 확인해 주세요.');
export const passwordField = z
  .string()
  .min(8, '8자 이상, 영문과 숫자를 함께 써 주세요.')
  .regex(/[a-z]/i, '8자 이상, 영문과 숫자를 함께 써 주세요.')
  .regex(/\d/, '8자 이상, 영문과 숫자를 함께 써 주세요.');
export const signupFields = z
  .object({
    name: z.string().trim().min(1, '이름을 입력해 주세요.'),
    email: emailField,
    password: z
      .string()
      .min(12, '비밀번호는 12자 이상이어야 해요.')
      .pipe(passwordField),
    confirm: z.string(),
  })
  .refine((value) => !!value.confirm && value.confirm === value.password, {
    path: ['confirm'],
    message: '비밀번호를 다시 확인해 주세요.',
  });
export function fieldMessage(schema: z.ZodType<string>, value: string) {
  const result = schema.safeParse(value);
  return result.success ? '' : result.error.issues[0].message;
}
export function signupErrors(values: z.input<typeof signupFields>) {
  const errors = { name: '', email: '', password: '', confirm: '' };
  const result = signupFields.safeParse(values);
  if (!result.success)
    for (const issue of result.error.issues) {
      const field = issue.path[0] as keyof typeof errors;
      if (field in errors && !errors[field]) errors[field] = issue.message;
    }
  return errors;
}

export const requiredNameField = z
  .string()
  .trim()
  .min(1, '이름을 입력해 주세요.');
export const accountPasswordField = z
  .string()
  .min(12, '비밀번호는 12~128자로 입력해 주세요.')
  .max(128, '비밀번호는 12~128자로 입력해 주세요.');
export const confirmationField = (password: string, message: string) =>
  z
    .string()
    .min(1, message)
    .refine((value) => value === password, message);
