import {
  authSessionSchema,
  changePasswordRequestSchema,
  loginRequestSchema,
  type AuthSession,
  type ChangePasswordRequest,
  type LoginRequest,
} from '@papers/schemas';
import { z } from 'zod';
import { createV2Client } from '@/lib/api/v2-client';

export const identityV2Enabled = () =>
  process.env.NEXT_PUBLIC_IDENTITY_API_MODE !== 'legacy';
const base = () =>
  process.env.NEXT_PUBLIC_IDENTITY_API_URL ??
  (process.env.NODE_ENV === 'production'
    ? '/api/identity'
    : 'http://localhost:4010');

export { V2ApiError as IdentityApiError } from '@/lib/api/v2-client';
export const identityRequest = createV2Client(base);
export const loginV2 = (input: LoginRequest) =>
  identityRequest('auth/login', authSessionSchema, {
    method: 'POST',
    body: loginRequestSchema.parse(input),
  });
export const readSessionV2 = (signal?: AbortSignal) =>
  identityRequest('auth/me', authSessionSchema, { signal });
export const changePasswordV2 = (
  input: ChangePasswordRequest,
  session: AuthSession,
) =>
  identityRequest('auth/password', z.undefined(), {
    method: 'POST',
    csrf: session.csrf_token,
    body: changePasswordRequestSchema.parse(input),
  });
export const logoutV2 = (session: AuthSession) =>
  identityRequest('auth/logout', z.undefined(), {
    method: 'POST',
    csrf: session.csrf_token,
  });
