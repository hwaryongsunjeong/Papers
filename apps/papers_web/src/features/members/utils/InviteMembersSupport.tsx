import { z } from 'zod';
const invitationEmailSchema = z.string().regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
export const validEmail = (value: string) =>
  invitationEmailSchema.safeParse(value).success;
