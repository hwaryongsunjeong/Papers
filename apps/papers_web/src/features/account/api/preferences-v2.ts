import {
  notificationPreferencesSchema,
  type NotificationPreferences,
  type AuthSession,
} from '@papers/schemas';
import { identityRequest } from '@/features/auth/api/identity-v2';
export const notificationPreferencesKey = (userId: string) =>
  ['private', 'notification-preferences', 'v2', userId] as const;
export const readNotificationPreferences = (signal?: AbortSignal) =>
  identityRequest(
    'me/notification-preferences',
    notificationPreferencesSchema,
    { signal },
  );
export const saveNotificationPreferences = (
  body: NotificationPreferences,
  session: AuthSession,
) =>
  identityRequest(
    'me/notification-preferences',
    notificationPreferencesSchema,
    {
      method: 'PUT',
      csrf: session.csrf_token,
      body: notificationPreferencesSchema.parse(body),
    },
  );
