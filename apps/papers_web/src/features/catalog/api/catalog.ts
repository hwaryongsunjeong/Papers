import { api } from '@/lib/api/client';
import { catalogInputSchema, catalogItemSchema } from '../schemas/catalog';
import type { z } from 'zod';
type Target = { space: string; kind: 'templates' | 'blocks'; id?: string };
const path = ({ space, kind, id }: Target) =>
  `/spaces/${encodeURIComponent(space)}/${kind}${id ? '/' + encodeURIComponent(id) : ''}`;
export function saveCatalogItem(
  input: Target & { body: z.input<typeof catalogInputSchema> },
  csrf: string,
) {
  return api('document', path(input), {
    method: input.id ? 'PATCH' : 'POST',
    csrf,
    body: catalogInputSchema.parse(input.body),
    schema: catalogItemSchema,
  });
}
export function deleteCatalogItem(
  input: Target & { version: number },
  csrf: string,
) {
  return api('document', path(input), {
    method: 'DELETE',
    csrf,
    body: { version: input.version },
  });
}
