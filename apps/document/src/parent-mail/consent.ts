import { lmsCurrentConsentSchema, lmsIdSchema } from '@papers/schemas';
import { MailFailure } from './runtime.js';
export class CurrentConsent {
  constructor(
    private readonly base: string,
    private readonly token: string,
  ) {
    const url = new URL(base);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      token.length < 32
    )
      throw new Error('Invalid LMS consent configuration');
  }
  async read(userId: string) {
    try {
      const id = lmsIdSchema.parse(userId);
      const response = await fetch(
        this.base.replace(/\/$/, '') +
          '/internal/v1/learners/' +
          encodeURIComponent(id) +
          '/consent',
        {
          headers: { Authorization: 'Bearer ' + this.token },
          redirect: 'error',
          cache: 'no-store',
          signal: AbortSignal.timeout(5000),
        },
      );
      if (!response.ok) throw new Error('Consent unavailable');
      const value = lmsCurrentConsentSchema.parse(await response.json());
      if (value.user_id !== id) throw new Error('Consent subject mismatch');
      return value;
    } catch {
      throw new MailFailure('CONSENT_UNAVAILABLE');
    }
  }
}
