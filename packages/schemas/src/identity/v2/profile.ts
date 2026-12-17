import { z } from 'zod';
const profileFields = {
  display_name: z
    .string()
    .trim()
    .min(1, '표시 이름을 입력해 주세요.')
    .max(40, '표시 이름은 40자까지 입력할 수 있어요.'),
  contact_email: z
    .string()
    .trim()
    .max(254)
    .pipe(z.email('연락 이메일 형식을 확인해 주세요.'))
    .nullable(),
  intro: z.string().trim().max(160, '소개는 160자까지 입력할 수 있어요.'),
};
export const identityProfileSchema = z.object({
  ...profileFields,
  updated_at: z.iso.datetime(),
});
export const updateProfileRequestSchema = z
  .object(profileFields)
  .partial()
  .strict();
export type IdentityProfile = z.infer<typeof identityProfileSchema>;
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;
