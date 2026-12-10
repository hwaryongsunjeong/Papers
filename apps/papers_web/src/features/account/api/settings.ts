import {
  preferencePatchSchema,
  passwordInputSchema,
  deleteSpaceInputSchema,
} from '../schemas/settings';
import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';
import {
  profileSchema,
  spaceSettingsSchema,
  profilePatchSchema,
  spacePatchSchema,
  preferencesSchema,
} from '../schemas/settings';
import type { z } from 'zod';
export const settingsPath = (spaceId?: string) =>
  spaceId
    ? `/spaces/${encodeURIComponent(spaceId)}/settings`
    : '/account/profile';
export function settingsOptions(userId: string, spaceId?: string) {
  const path = settingsPath(spaceId);
  return queryOptions({
    queryKey: apiKey(userId, 'identity', path),
    staleTime: 0,
    queryFn: async ({
      signal,
    }): Promise<
      z.infer<typeof profileSchema> | z.infer<typeof spaceSettingsSchema>
    > =>
      spaceId
        ? api('identity', path, { signal, schema: spaceSettingsSchema })
        : api('identity', path, { signal, schema: profileSchema }),
  });
}
export const saveProfile = (
  body: z.input<typeof profilePatchSchema>,
  csrf: string,
) =>
  api('identity', '/account/profile', {
    method: 'PATCH',
    csrf,
    body: profilePatchSchema.parse(body),
    schema: profileSchema,
  });
export const saveSpaceSettings = (
  spaceId: string,
  body: z.input<typeof spacePatchSchema>,
  csrf: string,
) =>
  api('identity', settingsPath(spaceId), {
    method: 'PATCH',
    csrf,
    body: spacePatchSchema.parse(body),
    schema: spaceSettingsSchema,
  });
export const changePassword = (
  body: { currentPassword: string; newPassword: string },
  csrf: string,
) =>
  api('identity', '/account/password', {
    method: 'POST',
    csrf,
    body: passwordInputSchema.parse(body),
  });
export const deleteSpace = (
  spaceId: string,
  confirmName: string,
  csrf: string,
) =>
  api('identity', `/spaces/${encodeURIComponent(spaceId)}`, {
    method: 'DELETE',
    csrf,
    body: deleteSpaceInputSchema.parse({ confirmName }),
  });
export const readPreferences = () =>
  api('identity', '/account/preferences', { schema: preferencesSchema });
export const savePreferences = (
  body: Partial<z.infer<typeof preferencesSchema>> & { version: number },
  csrf: string,
) =>
  api('identity', '/account/preferences', {
    method: 'PATCH',
    csrf,
    body: preferencePatchSchema.parse(body),
    schema: preferencesSchema,
  });
