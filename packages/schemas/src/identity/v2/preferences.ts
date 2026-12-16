import { z } from 'zod';
export const notificationPreferencesSchema = z
  .object({
    comments: z.boolean(),
    review: z.boolean(),
    summary: z.boolean(),
  })
  .strict();
export type NotificationPreferences = z.infer<
  typeof notificationPreferencesSchema
>;
// DEFAULT: Identity v2 contract; only new preferences use these defaults.
export const defaultNotificationPreferences: NotificationPreferences = {
  comments: true,
  review: true,
  summary: false,
};
