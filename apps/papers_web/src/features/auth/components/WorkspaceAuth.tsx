'use client';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { AuthSession } from '@papers/schemas';
import { LoadingState } from '@/components/common/LoadingState';
import {
  ConnectionUnavailable,
  useNetworkOnline,
} from '@/components/common/ConnectionUnavailable';
import { identityV2Enabled } from '../api/identity-v2';
import { useIdentitySession } from '../api/session-v2';

export const IdentityContext = createContext<AuthSession | null>(null);
export const useAuthenticatedIdentity = () => useContext(IdentityContext);

function SessionGate({ children }: { children: ReactNode }) {
  const session = useIdentitySession();
  const online = useNetworkOnline();
  const [reconnecting, setReconnecting] = useState(false);
  const reconnect = async () => {
    setReconnecting(true);
    try {
      await session.refetch({ cancelRefetch: false });
    } finally {
      setReconnecting(false);
    }
  };
  const router = useRouter();
  const target =
    session.data === null
      ? '/login'
      : session.data?.user.must_change_password
        ? '/change-password'
        : null;
  useEffect(() => {
    if (!session.isError && target) router.replace(target);
  }, [router, target, session.isError]);
  if (session.isError || !online || reconnecting)
    return (
      <ConnectionUnavailable
        onRetry={() => void reconnect()}
        retrying={session.isFetching || reconnecting}
      />
    );
  if (!session.data || target) return <LoadingState />;
  return (
    <IdentityContext.Provider value={session.data}>
      {children}
    </IdentityContext.Provider>
  );
}
export function WorkspaceAuth({ children }: { children: ReactNode }) {
  const path = usePathname();
  const params = useSearchParams();
  const preview =
    process.env.NODE_ENV !== 'production' &&
    (path.startsWith('/preview/') || params.get('preview') === '1');
  if (!identityV2Enabled() || preview) return children;
  return <SessionGate>{children}</SessionGate>;
}
