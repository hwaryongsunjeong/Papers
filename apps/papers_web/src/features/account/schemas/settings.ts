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
