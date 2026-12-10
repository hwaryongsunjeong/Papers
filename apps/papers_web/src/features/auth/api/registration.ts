import type { z } from 'zod';
import type { registrationSchema } from '../schemas/auth';
import { readSession } from './session';
import { registerUser } from './auth';

export type Registration = z.input<typeof registrationSchema>;

/** A lost response is reconciled by the authenticated email, never by retrying POST. */
export async function registerAndRecover(input: Registration): Promise<void> {
  try {
    const current = await readSession();
    await registerUser(input, current.csrfToken);
  } catch (error) {
    const restored = await readSession().catch(() => null);
    if (restored?.user?.email === input.email.trim().toLowerCase()) return;
    throw error;
  }
}
