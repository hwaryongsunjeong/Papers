'use client';
import { SkeletonState } from '@/components/common/LoadingState';
import type { z } from 'zod';
import type {
  preferenceEntrySchema,
  preferencesSchema,
} from '@/features/account/schemas/settings';
import type { eventSchema } from '@/features/home/schemas/calendar';
import type { notificationSchema } from '@/features/search/schemas/notification';
import { usePreferencesQueue } from '@/features/account/hooks/usePreferencesQueue';
import { createContext, useContext, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useProductResources } from '@/features/workspace/hooks/useProductResources';
import { useSession } from '@/features/auth/api/session';
import {
  type Account,
  type Space,
  type ServerDocument,
  type Member,
  type CatalogItem,
} from '@/lib/api/client';
import type { Profile } from '@/features/account/utils/settingsModel';
import { Button } from '@/components/ui';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';

export const statusLabel = {
  draft: '작성한 문서',
  review: '검토대기',
  approved: '확정',
  rejected: '반려',
} as const;
export const roleLabel: Record<string, string> = {
  admin: '관리자',
  executive: '임원',
  leader: '팀장',
  member: '직원',
};
export const serverId = (id: string) => /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id);
export type PreferenceEntry = z.infer<typeof preferenceEntrySchema>;
export type Preferences = z.infer<typeof preferencesSchema>;
export type ServerEvent = z.infer<typeof eventSchema>;
export type ServerNotification = z.infer<typeof notificationSchema>;
export type ProductSpace = Space & { avatar?: string; docs: ServerDocument[] };
export type ProductData = {
  loading: boolean;
  account: Account;
  profile: Profile;
  companyMembers: (Member & { email?: string })[];
  preferences: Preferences;
  events: ServerEvent[];
  notifications: ServerNotification[];
  savePreferences: (
    change: (current: Preferences) => Partial<Preferences>,
  ) => Promise<boolean>;
  spaces: ProductSpace[];
  space?: ProductSpace;
  members: (Member & { email?: string })[];
  templates: (CatalogItem & { spaceId: string })[];
  blocks: (CatalogItem & { spaceId: string })[];
  refresh: () => Promise<void>;
};
export const ProductContext = createContext<ProductData | null>(null);
export const useProduct = () => useContext(ProductContext);

// DEFAULT: 기획서 v7 화면 단계에서는 백엔드 없이 목 데이터로 모든 화면을 연다.
// 서버를 연결하는 작업에서 NEXT_PUBLIC_API_MODE=server 로 켜거나 기본값을 바꾼다.
const screenOnly = () => process.env.NEXT_PUBLIC_API_MODE !== 'server';

// Only explicit reference routes use browser fixtures. Normal product routes
// never fall back to preview data after an API error or an anonymous response.
export function ProductProvider({ children }: { children: ReactNode }) {
  const identity = useAuthenticatedIdentity();
  if (identity) return children;
  return <LegacyProductProvider>{children}</LegacyProductProvider>;
}
function LegacyProductProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const params = useSearchParams();
  const requestedSpace = path.startsWith('/spaces/')
    ? path.split('/')[2]
    : undefined;
  const preview =
    path.startsWith('/preview/') ||
    screenOnly() ||
    params.get('preview') === '1' ||
    (!!requestedSpace &&
      [
        'demo',
        'block-puzzle',
        'prototype',
        'card-battler',
        'puzzle-island',
        'local',
      ].includes(requestedSpace));
  const session = useSession(!preview);
  const client = useQueryClient();
  const account = session.account;
  const user = account?.user;
  const resources = useProductResources(account, path, !preview);
  const preferencesQueue = usePreferencesQueue(
    account,
    resources.preferenceKey,
    !preview,
  );
  const mutationError = preferencesQueue.error;
  if (preview) return children;
  if (!user || resources.missingSpace)
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-5 p-8">
        <h1 className="text-2xl font-bold">Papers</h1>
        {session.isError || resources.error ? (
          <p role="alert">
            {session.error?.message ?? resources.error?.message}
          </p>
        ) : account && !user ? (
          <p>로그인하고 팀의 문서를 확인해 주세요.</p>
        ) : (
          <SkeletonState />
        )}
        {account && !user ? (
          <Button asChild>
            <Link href="/login">로그인</Link>
          </Button>
        ) : (
          (session.isError || !!resources.error) && (
            <Button
              onClick={() => {
                void session.refetch();
                void client.invalidateQueries({
                  queryKey: ['private', user?.id],
                });
              }}
            >
              다시 연결
            </Button>
          )
        )}
        <Link href="/">홈으로</Link>
      </main>
    );
  return (
    <ProductContext.Provider
      key={user.id}
      value={{
        account,
        loading: resources.loading,
        ...resources.data,
        savePreferences: preferencesQueue.savePreferences,
        refresh: async () => {
          await client.invalidateQueries({
            predicate: (query) => query.queryKey.includes(user.id),
          });
        },
      }}
    >
      {(mutationError || resources.error || session.error) && (
        <p
          className="fixed top-2 left-1/2 z-50 max-w-lg rounded-xl bg-white p-4 shadow-lg"
          role="alert"
        >
          {mutationError || resources.error?.message || session.error?.message}
          {resources.error && (
            <Button
              variant="outline"
              onClick={() =>
                void client.refetchQueries({
                  predicate: (q) =>
                    q.queryKey.includes(user.id) && q.state.status === 'error',
                })
              }
            >
              다시 불러오기
            </Button>
          )}
        </p>
      )}
      {children}
    </ProductContext.Provider>
  );
}
