import { z } from 'zod';
export const invitationSchema = z.object({
  companyId: z.string(),
  company: z.string(),
  email: z.string(),
  existingAccount: z.boolean(),
  state: z.string(),
});
export const pendingInvitationSchema = z.object({
  id: z.string(),
  companyId: z.string(),
  company: z.string(),
  expiresAt: z.string(),
});
export const pendingInvitationsSchema = z.object({
  invitations: z.array(pendingInvitationSchema),
});
export const setupSchema = z.object({
  state: z.enum(['required', 'invited', 'complete']),
  canInvite: z.boolean(),
  pendingEmail: z.string().optional(),
  expiresAt: z.string().optional(),
});
export const tokenSchema = z.object({ token: z.string() });
export const companyCreatedSchema = z.object({ companyId: z.string() });

export const legacyInvitationInputSchema = z.object({
  email: z.string(),
  role: z.string(),
  spaceIds: z.array(z.string()).optional(),
  teamName: z.string().optional(),
  replacePending: z.boolean().optional(),
});
export const claimInvitationInputSchema = z.object({});
