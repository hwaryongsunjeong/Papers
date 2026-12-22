import { z } from 'zod';
import {
  departmentKeySchema,
  identityRoleSchema,
  identityUserSchema,
  loginIdSchema,
  newPasswordSchema,
} from './auth';

export const createUserRequestSchema = z.strictObject({
  name: z.string().trim().min(1).max(40),
  login_id: z.string().trim().toLowerCase().pipe(loginIdSchema),
  role: z.enum(['STAFF', 'LEAD']),
  department_key: departmentKeySchema,
});
export const temporaryPasswordSchema = newPasswordSchema.length(12).nullable();
export const createUserResponseSchema = z.object({
  user: identityUserSchema,
  temporary_password: temporaryPasswordSchema,
});
export const resetPasswordResponseSchema = z.object({
  temporary_password: temporaryPasswordSchema,
});
export const usersQuerySchema = z.strictObject({
  department_key: departmentKeySchema.optional(),
  role: identityRoleSchema.optional(),
  is_active: z.enum(['true', 'false']).optional(),
  q: z.string().trim().max(80).optional(),
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const usersResponseSchema = z.object({
  items: z.array(identityUserSchema),
  next_cursor: z.string().nullable(),
});
export const departmentsResponseSchema = z.object({
  items: z.array(z.object({ key: departmentKeySchema, name: z.string() })),
});
export type CreateUserRequest = z.infer<typeof createUserRequestSchema>;
export type UsersQuery = z.infer<typeof usersQuerySchema>;

export const updateUserRequestSchema = z
  .strictObject({
    name: createUserRequestSchema.shape.name.optional(),
    is_active: z.boolean().optional(),
    version: z.number().int().positive(),
  })
  .refine(
    (input) => input.name !== undefined || input.is_active !== undefined,
    { message: '수정할 값을 입력해 주세요.' },
  );
export type UpdateUserRequest = z.infer<typeof updateUserRequestSchema>;

export const deleteUserRequestSchema = z.strictObject({
  version: z.number().int().positive(),
  confirm_login_id: createUserRequestSchema.shape.login_id,
});
export type DeleteUserRequest = z.infer<typeof deleteUserRequestSchema>;
export const retiredUsersResponseSchema = z.object({
  ids: z.array(z.uuid()).max(100),
  next_cursor: z.uuid().nullable(),
});
