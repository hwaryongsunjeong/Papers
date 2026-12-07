'use client';
import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { SignupDraftProvider } from '@/features/auth/model/SignupDraftProvider';
import { DraftProvider } from './DraftProvider';
import { createQueryClient } from '@/lib/api/query-client';
/** One memory-only cache per mounted browser tree; never a server module singleton. */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <SignupDraftProvider>
        <DraftProvider>{children}</DraftProvider>
      </SignupDraftProvider>
    </QueryClientProvider>
  );
}
