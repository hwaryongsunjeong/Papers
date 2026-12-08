import { z } from 'zod';
import { spaceSchema } from '@/features/auth/schemas/session';
export const notificationsSchema = z.object({
  documentStatus: z.boolean(),
  reportArrival: z.boolean(),
  comments: z.boolean(),
});
export const profileSchema = z.object({
  id: z.string(),
  name: z.string(),
  job: z.string(),
  bio: z.string(),
  focus: z.string(),
  hours: z.string(),
  timezone: z.string(),
  avatar: z.string(),
  notifications: notificationsSchema,
});
export const spaceSettingsSchema = spaceSchema.extend({
  description: z.string(),
  avatar: z.string(),
  report: z.object({
    enabled: z.boolean(),
    notify: z.boolean(),
    language: z.enum(['all', 'ko', 'en']),
  }),
});
export const profilePatchSchema = profileSchema.omit({ id: true }).partial();
export const spacePatchSchema = spaceSettingsSchema
  .pick({
    name: true,
    description: true,
    avatar: true,
    color: true,
    gameId: true,
    report: true,
  })
  .partial();
export const preferenceEntrySchema = z.object({
  spaceId: z.string(),
  id: z.string(),
  kind: z.enum(['templates', 'blocks']),
});
export const preferencesSchema = z.object({
  version: z.number().int(),
  pinnedSpaces: z.array(z.string()),
  favorites: z.array(preferenceEntrySchema),
  recent: z.array(preferenceEntrySchema),
  compact: z.boolean().nullable(),
});

export const previewPasswordSchema = z
  .object({
    current: z.string().min(1, '현재 비밀번호를 입력해 주세요.'),
    password: z
      .string()
      .min(8, '영문과 숫자를 포함해 8자 이상 입력해 주세요.')
      .regex(/[A-Za-z]/, '영문과 숫자를 포함해 8자 이상 입력해 주세요.')
      .regex(/\d/, '영문과 숫자를 포함해 8자 이상 입력해 주세요.'),
    confirmation: z.string(),
  })
  .refine(
    (value) => !!value.confirmation && value.confirmation === value.password,
    { path: ['confirmation'], message: '새 비밀번호가 일치하지 않아요.' },
  );
export const passwordChangeFormSchema = z
  .object({ current: z.string(), next: z.string(), confirm: z.string() })
  .refine(
    (value) => value.next === value.confirm,
    '새 비밀번호가 일치하지 않습니다.',
  );

export const preferencePatchSchema = preferencesSchema
  .partial()
  .required({ version: true });
export const passwordInputSchema = z.object({
  currentPassword: z.string(),
  newPassword: z.string(),
});
export const deleteSpaceInputSchema = z.object({ confirmName: z.string() });
