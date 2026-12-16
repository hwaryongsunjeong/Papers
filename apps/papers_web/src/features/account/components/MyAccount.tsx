'use client';
import { ProfileV2 } from './ProfileV2';
import { NotificationPreferencesV2 } from './NotificationPreferencesV2';
import { useSyncExternalStore } from 'react';
import { useProduct } from '@/providers/ProductProvider';
import { SettingsEntry } from './SettingsEntry';
import { usePreviewIdentity } from '@/features/department/hooks/usePreviewIdentity';
import { PreviewAccount } from './PreviewAccount';
import { SkeletonState } from '@/components/common/LoadingState';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import Link from 'next/link';
import { Button } from '@/components/ui';
import {
  subscribe,
  clientReady,
  serverReady,
} from '@/features/auth/utils/LoginSupport';
export function MyAccount({ settings = false }: { settings?: boolean }) {
  const product = useProduct();
  const authenticated = useAuthenticatedIdentity();
  const { identity } = usePreviewIdentity();
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  if (!ready) return <SkeletonState />;
  if (authenticated)
    return (
      <main className="mx-auto max-w-xl space-y-5 p-8">
        <h1 className="text-2xl font-bold">
          {settings ? '계정 설정' : '내 계정'}
        </h1>
        <p>계정 이름: {authenticated.user.name}</p>
        <p className="break-all">
          로그인 이메일: {authenticated.user.login_id}
        </p>
        <Button asChild>
          <Link href="/change-password">비밀번호 변경</Link>
        </Button>
        <ProfileV2
          key={'profile:' + authenticated.user.id}
          session={authenticated}
        />
        {settings && (
          <NotificationPreferencesV2
            key={'notifications:' + authenticated.user.id}
            session={authenticated}
          />
        )}
      </main>
    );
  if (product)
    return <SettingsEntry initialTab={settings ? 'security' : 'profile'} />;
  return (
    <PreviewAccount
      key={`${settings ? 'settings' : 'profile'}-${identity.role}-${identity.department}`}
      settings={settings}
    />
  );
}
