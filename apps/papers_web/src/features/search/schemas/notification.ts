import { z } from 'zod';
export const notificationSchema = z.object({
  id: z.string(),
  spaceId: z.string(),
  documentId: z.string(),
  title: z.string(),
  kind: z.enum(['review-request', 'approve', 'reject', 'comment']),
  createdAt: z.string(),
  readAt: z.string().nullable(),
});
