'use client';
import { useSyncExternalStore } from 'react';
import { useProduct } from '@/providers/ProductProvider';
import { SettingsEntry } from './SettingsEntry';
import { usePreviewIdentity } from '@/features/department/hooks/usePreviewIdentity';
import { PreviewAccount } from './PreviewAccount';
import { SkeletonState } from '@/components/common/LoadingState';
import {
  subscribe,
  clientReady,
  serverReady,
} from '@/features/auth/utils/LoginSupport';
export function MyAccount({ settings = false }: { settings?: boolean }) {
  const product = useProduct();
  const { identity } = usePreviewIdentity();
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  if (!ready) return <SkeletonState />;
  if (product)
    return <SettingsEntry initialTab={settings ? 'security' : 'profile'} />;
  return (
    <PreviewAccount
      key={`${settings ? 'settings' : 'profile'}-${identity.role}-${identity.department}`}
      settings={settings}
    />
  );
}
