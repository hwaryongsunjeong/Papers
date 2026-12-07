import type { PendingInvitation } from '../api/invitations';

/**
 * The letter on screen. A picked letter follows the latest pending list so a
 * revoked one closes; it is held only while accepting or celebrating.
 */
export function openLetter(
  invitations: PendingInvitation[],
  {
    picked,
    seen,
    hold,
  }: { picked: PendingInvitation | null; seen: string[]; hold: boolean },
) {
  if (picked)
    return hold
      ? picked
      : (invitations.find((invite) => invite.id === picked.id) ?? null);
  return invitations.find((invite) => !seen.includes(invite.id)) ?? null;
}
