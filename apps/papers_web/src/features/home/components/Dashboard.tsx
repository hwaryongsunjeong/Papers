'use client';
import { useSyncExternalStore } from 'react';
import { EmployeeHome } from './EmployeeHome';
import { ExecutiveHome } from './ExecutiveHome';
import { AppFrame } from './AppFrame';
import { SkeletonState } from '@/components/common/LoadingState';
import { usePreviewIdentity } from '@/features/department/hooks/usePreviewIdentity';
import {
  subscribe,
  clientReady,
  serverReady,
} from '@/features/auth/utils/LoginSupport';
import type { HomeState } from '../hooks/useDashboard';
export type { HomeState } from '../hooks/useDashboard';
// Keep historical preview route props compatible; account loading must never
// select the retired space-folder dashboard.
export function Dashboard({
  sample = false,
}: {
  sample?: boolean;
  state?: HomeState;
}) {
  const { identity } = usePreviewIdentity();
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  return (
    <AppFrame spaces={[]} base="/" sample={sample} home>
      {!ready ? (
        <SkeletonState />
      ) : identity.role === 'ADMIN' ? (
        <ExecutiveHome />
      ) : (
        <EmployeeHome />
      )}
    </AppFrame>
  );
}
