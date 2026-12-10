import type { z } from 'zod';
import type {
  companyPermissionsSchema,
  spaceSchema,
  accountSchema,
  memberSchema,
} from '@/features/auth/schemas/session';
import type {
  contentSchema,
  documentSchema,
} from '@/features/documents/schemas/document';
import type { catalogItemSchema } from '@/features/catalog/schemas/catalog';
export type CompanyPermissions = z.infer<typeof companyPermissionsSchema>;
export type Space = z.infer<typeof spaceSchema>;
export type Account = z.infer<typeof accountSchema>;
export type Member = z.infer<typeof memberSchema>;
export type Content = z.infer<typeof contentSchema>;
export type ServerDocument = z.infer<typeof documentSchema>;
export type CatalogItem = z.infer<typeof catalogItemSchema>;
