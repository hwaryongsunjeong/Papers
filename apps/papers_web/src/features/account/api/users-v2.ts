import { z } from 'zod';
import {
  deleteUserRequestSchema,
  type DeleteUserRequest,
  createUserRequestSchema,
  updateUserRequestSchema,
  identityUserSchema,
  type UpdateUserRequest,
  createUserResponseSchema,
  resetPasswordResponseSchema,
  usersResponseSchema,
  type AuthSession,
  type CreateUserRequest,
  type IdentityUser,
} from '@papers/schemas';
import { identityRequest } from '@/features/auth/api/identity-v2';

export async function listEmployeesV2(signal: AbortSignal) {
  const users: IdentityUser[] = [];
  let cursor: string | null = null;
  do {
    const page: { items: IdentityUser[]; next_cursor: string | null } =
      await identityRequest(
        'users?limit=100' +
          (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''),
        usersResponseSchema,
        { signal },
      );
    users.push(...page.items);
    cursor = page.next_cursor;
  } while (cursor);
  return users;
}
export const createUserV2 = (
  input: CreateUserRequest,
  session: AuthSession,
  key: string,
) =>
  identityRequest('users', createUserResponseSchema, {
    method: 'POST',
    body: createUserRequestSchema.parse(input),
    csrf: session.csrf_token,
    idempotencyKey: key,
  });
export const resetPasswordV2 = (
  id: string,
  session: AuthSession,
  key: string,
) =>
  identityRequest(
    `users/${encodeURIComponent(id)}/password-reset`,
    resetPasswordResponseSchema,
    { method: 'POST', csrf: session.csrf_token, idempotencyKey: key },
  );

export const updateUserV2 = (
  id: string,
  input: UpdateUserRequest,
  session: AuthSession,
) =>
  identityRequest(`users/${encodeURIComponent(id)}`, identityUserSchema, {
    method: 'PATCH',
    body: updateUserRequestSchema.parse(input),
    csrf: session.csrf_token,
  });

export const deleteUserV2 = (
  id: string,
  input: DeleteUserRequest,
  session: AuthSession,
) =>
  identityRequest(`users/${encodeURIComponent(id)}`, z.undefined(), {
    method: 'DELETE',
    body: deleteUserRequestSchema.parse(input),
    csrf: session.csrf_token,
  });
