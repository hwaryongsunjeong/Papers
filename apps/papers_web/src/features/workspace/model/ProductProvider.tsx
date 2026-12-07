'use client';
import {
  createContext,
  useContext,
  useState,
  useRef,
  type ReactNode,
} from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useProductResources } from './useProductResources';
import { useSession } from '@/features/auth/api/session';
import {
  api,
  type Account,
  type Space,
  type ServerDocument,
  type Member,
  type CatalogItem,
} from '@/lib/api/client';
import { sessionKey } from '@/lib/api/query-client';
import type { Profile } from '@/features/account/model/settingsModel';
import { Button } from '@/components/ui/button';
import { Welcome } from '@/features/marketing/components/Welcome';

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
export type PreferenceEntry = {
  spaceId: string;
  id: string;
  kind: 'templates' | 'blocks';
};
export type Preferences = {
  version: number;
  pinnedSpaces: string[];
  favorites: PreferenceEntry[];
  recent: PreferenceEntry[];
  compact: boolean | null;
};
export type ServerEvent = {
  id: string;
  spaceId: string;
  authorId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  kind: 'report' | 'review' | 'team';
  documentId: string | null;
  version: number;
};
export type ServerNotification = {
  id: string;
  spaceId: string;
  documentId: string;
  title: string;
  kind: 'review-request' | 'approve' | 'reject' | 'comment';
  createdAt: string;
  readAt: string | null;
};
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
const ProductContext = createContext<ProductData | null>(null);
export const useProduct = () => useContext(ProductContext);

// DEFAULT: 기획서 v7 화면 단계에서는 백엔드 없이 목 데이터로 모든 화면을 연다.
// 서버를 연결하는 작업에서 NEXT_PUBLIC_API_MODE=server 로 켜거나 기본값을 바꾼다.
const screenOnly = () => process.env.NEXT_PUBLIC_API_MODE !== 'server';

// Only explicit reference routes use browser fixtures. Normal product routes
// never fall back to preview data after an API error or an anonymous response.
export function ProductProvider({ children }: { children: ReactNode }) {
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
  const [mutationError, setMutationError] = useState('');
  const prefQueue = useRef<Promise<unknown>>(Promise.resolve());
  const account = session.account;
  const user = account?.user;
  const resources = useProductResources(account, path, !preview);
  if (preview) return children;
  // Home is the public landing until the session is confirmed as anonymous.
  if (path === '/' && account && !user) return <Welcome />;
  if (!user || resources.missingSpace)
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-5 p-8">
        <h1 className="text-2xl font-bold">Papers</h1>
        <p role={session.isError || !!resources.error ? 'alert' : 'status'}>
          {session.error?.message ||
            resources.error?.message ||
            (resources.missingSpace
              ? '접근할 수 없는 스페이스예요. 홈에서 다시 선택해 주세요.'
              : account && !user
                ? '로그인하고 팀의 문서를 확인해 주세요.'
                : '워크스페이스를 불러오고 있어요.')}
        </p>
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
        savePreferences: (change) => {
          const save = async () => {
            setMutationError('');
            try {
              if (
                client.getQueryData<Account>(sessionKey)?.user?.id !== user.id
              )
                throw new Error('계정이 변경됐어요. 다시 로그인해 주세요.');
              const current = await api<Preferences>(
                'identity',
                '/account/preferences',
              );
              const allowed = new Set(account.spaces?.map((s) => s.id));
              const patch = change({
                ...current,
                pinnedSpaces: current.pinnedSpaces.filter((id) =>
                  allowed.has(id),
                ),
                favorites: current.favorites.filter((e) =>
                  allowed.has(e.spaceId),
                ),
                recent: current.recent.filter((e) => allowed.has(e.spaceId)),
              });
              const saved = await api<Preferences>(
                'identity',
                '/account/preferences',
                {
                  method: 'PATCH',
                  csrf: account.csrfToken,
                  body: { ...patch, version: current.version },
                },
              );
              client.setQueryData(resources.preferenceKey, saved);
              return true;
            } catch (error) {
              setMutationError(
                error instanceof Error
                  ? error.message
                  : '설정을 저장하지 못했어요.',
              );
              return false;
            }
          };
          const pending = prefQueue.current.then(save, save);
          prefQueue.current = pending;
          return pending;
        },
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
