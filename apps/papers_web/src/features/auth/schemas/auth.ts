import { z } from 'zod';
export const loginInputSchema = z.object({
  email: z.string(),
  password: z.string(),
});
export const registrationSchema = loginInputSchema.extend({
  name: z.string(),
  emailVerificationId: z.string().optional(),
  adminInvitationToken: z.string().optional(),
  agreements: z.object({ terms: z.string(), privacy: z.string() }),
});
export const acceptInviteSchema = z.object({
  email: z.string(),
  name: z.string().optional(),
  password: z.string().optional(),
});
export const emailProofSchema = z.object({
  state: z.enum([
    'none',
    'sending',
    'pending',
    'verified',
    'expired',
    'failed',
    'consumed',
  ]),
  email: z.string().optional(),
  challengeId: z.string().optional(),
  expiresAt: z.string().optional(),
  resendAfter: z.string().optional(),
  verifiedUntil: z.string().optional(),
  delivery: z.enum(['smtp', 'local']).optional(),
});
export const emailRequestSchema = z.object({ email: z.string() });
export const emailVerifySchema = z.object({
  challengeId: z.string(),
  code: z.string(),
});
