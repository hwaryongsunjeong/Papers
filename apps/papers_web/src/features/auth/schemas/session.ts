import { z } from 'zod';
const flag = z.union([z.boolean(), z.number()]);
export const companyPermissionsSchema = z.object({
  isOwner: flag.optional(),
  isAdministrator: flag.optional(),
  employeeEnabled: flag.optional(),
  employeeRole: z.string().nullable().optional(),
  policyVersion: z.number().optional(),
  version: z.number().optional(),
});
export const spaceSchema = companyPermissionsSchema.extend({
  id: z.string(),
  companyId: z.string(),
  name: z.string(),
  color: z.string(),
  role: z.string(),
  gameId: z.string().nullable(),
});
export const accountSchema = z.object({
  canCreateCompany: z.boolean().optional(),
  csrfToken: z.string(),
  user: z
    .object({ id: z.string(), name: z.string(), email: z.string() })
    .nullable(),
  companies: z
    .array(
      companyPermissionsSchema.extend({
        id: z.string(),
        name: z.string(),
        role: z.string(),
      }),
    )
    .optional(),
  spaces: z.array(spaceSchema).optional(),
});
export const memberSchema = companyPermissionsSchema.extend({
  id: z.string(),
  name: z.string(),
  email: z.string().optional(),
  role: z.string(),
  status: z.string(),
});
