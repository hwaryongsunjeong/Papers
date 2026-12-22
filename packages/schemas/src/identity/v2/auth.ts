import { z } from 'zod';

export const identityRoleSchema = z.enum(['ADMIN', 'LEAD', 'STAFF']);
export const departmentKeySchema = z.enum(['service', 'lab']);
export const loginIdSchema = z.email().max(80);
export const loginRequestSchema = z.strictObject({
  login_id: z.string().trim().toLowerCase().pipe(loginIdSchema),
  password: z.string().min(1).max(128),
});
export const newPasswordSchema = z
  .string()
  .min(8)
  .max(128)
  .regex(/[A-Za-z]/)
  .regex(/[0-9]/)
  .regex(/[^A-Za-z0-9\s]/);
export const changePasswordRequestSchema = z.strictObject({
  current_password: z.string().min(1).max(128),
  new_password: newPasswordSchema,
});

const userFields = {
  id: z.uuid(),
  login_id: loginIdSchema,
  name: z.string().min(1).max(40),
  is_active: z.boolean(),
  must_change_password: z.boolean(),
  deletion_due_at: z.iso.datetime().nullish(),
  created_at: z.iso.datetime(),
  version: z.number().int().positive(),
};
// Unknown roles must never become an authenticated principal with fallback privileges.
export const identityUserSchema = z.discriminatedUnion('role', [
  z.object({
    ...userFields,
    role: z.literal('ADMIN'),
    department_key: z.null(),
  }),
  z.object({
    ...userFields,
    role: z.literal('LEAD'),
    department_key: departmentKeySchema,
  }),
  z.object({
    ...userFields,
    role: z.literal('STAFF'),
    department_key: departmentKeySchema,
  }),
]);
export const authSessionSchema = z.object({
  user: identityUserSchema,
  csrf_token: z.string().min(32),
});
export const authErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  field_errors: z.record(z.string(), z.array(z.string())).optional(),
  trace_id: z.string(),
});
export type LoginRequest = z.input<typeof loginRequestSchema>;
export type ChangePasswordRequest = z.input<typeof changePasswordRequestSchema>;
export type IdentityUser = z.infer<typeof identityUserSchema>;
export type AuthSession = z.infer<typeof authSessionSchema>;
