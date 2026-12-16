import {
  identityProfileSchema,
  updateProfileRequestSchema,
  type UpdateProfileRequest,
  type AuthSession,
} from '@papers/schemas';
import { identityRequest } from '@/features/auth/api/identity-v2';
export const profileKey = (userId: string) =>
  ['private', 'profile', 'v2', userId] as const;
export const readProfileV2 = (signal?: AbortSignal) =>
  identityRequest('me/profile', identityProfileSchema, { signal });
export const saveProfileV2 = (
  body: UpdateProfileRequest,
  session: AuthSession,
) =>
  identityRequest('me/profile', identityProfileSchema, {
    method: 'PATCH',
    csrf: session.csrf_token,
    body: updateProfileRequestSchema.parse(body),
  });
