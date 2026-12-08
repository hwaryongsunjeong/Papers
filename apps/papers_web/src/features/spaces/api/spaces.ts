import { z } from 'zod';
import { api } from '@/lib/api/client';
const inputSchema = z.object({
  name: z.string(),
  color: z.string().optional(),
  gameId: z.string().nullable().optional(),
});
export const createSpace = (companyId: string, body: unknown, csrf: string) =>
  api('identity', `/companies/${encodeURIComponent(companyId)}/spaces`, {
    method: 'POST',
    csrf,
    body: inputSchema.parse(body),
    schema: z.object({ id: z.string() }),
  });
