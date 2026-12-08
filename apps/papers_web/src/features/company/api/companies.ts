import { z } from 'zod';
import { api } from '@/lib/api/client';
import { companyCreatedSchema } from '../schemas/invitations';
const companyInputSchema = z.object({
  name: z.string(),
  employeeRange: z.string(),
  requestId: z.string(),
});
export const createCompany = (body: unknown, csrf: string) =>
  api('identity', '/companies', {
    method: 'POST',
    csrf,
    body: companyInputSchema.parse(body),
    schema: companyCreatedSchema,
  });
