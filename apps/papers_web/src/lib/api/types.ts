import type { EditorBlock } from '@/features/editor/components/editorSchema';
export type Content = { schemaVersion: 1; blocks: EditorBlock[] };
export type CompanyPermissions = {
  isOwner?: boolean | number;
  isAdministrator?: boolean | number;
  employeeEnabled?: boolean | number;
  employeeRole?: string | null;
  policyVersion?: number;
  version?: number;
};
export type Space = CompanyPermissions & {
  id: string;
  companyId: string;
  name: string;
  color: string;
  role: string;
  gameId: string | null;
};
export type Account = {
  canCreateCompany?: boolean;
  user: { id: string; name: string; email: string } | null;
  csrfToken: string;
  companies?: ({
    id: string;
    name: string;
    role: string;
  } & CompanyPermissions)[];
  spaces?: Space[];
};
export type ServerDocument = {
  templateId?: string | null;
  createdAt?: string;
  updatedAt?: string;
  id: string;
  title: string;
  content: Content;
  body: string;
  version: number;
  status: 'draft' | 'review' | 'approved' | 'rejected';
  authorId: string;
  reviewerId: string | null;
  referenceIds: string[];
  currentReason: string | null;
};
export type CatalogItem = {
  id: string;
  name: string;
  description: string;
  category: string;
  content: Content;
  version: number;
  authorId: string | null;
  readOnly: boolean;
};
export type Member = CompanyPermissions & {
  id: string;
  name: string;
  role: string;
  status: string;
};
