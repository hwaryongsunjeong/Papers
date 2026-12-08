'use client';
import { useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { createLegacyInvitation } from '../api/invitations';

type InvitationBatch = {
  companyId: string;
  csrf: string;
  emails: string[];
  role: string;
  spaceIds: string[];
  completed: string[];
  onCreated: (email: string, token: string) => void;
};

/** Serial POSTs, with acknowledgement recorded before starting the next recipient. */
export function useInvitationBatch() {
  const inFlight = useRef(false);
  const mutation = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (input: InvitationBatch) => {
      const completed = new Set(input.completed);
      for (const email of input.emails) {
        if (completed.has(email)) continue;
        const result = await createLegacyInvitation(
          input.companyId,
          {
            email,
            role: input.role,
            spaceIds: input.spaceIds,
          },
          input.csrf,
        );
        completed.add(email);
        input.onCreated(email, result.token);
      }
    },
  });
  async function send(input: InvitationBatch) {
    if (inFlight.current) return false;
    inFlight.current = true;
    try {
      await mutation.mutateAsync(input);
      return true;
    } finally {
      inFlight.current = false;
      mutation.reset();
    }
  }
  return { send, isPending: mutation.isPending };
}
