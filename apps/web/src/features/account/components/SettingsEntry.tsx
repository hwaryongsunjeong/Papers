'use client';
import { AppFrame } from '@/features/home/components/AppFrame';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth/api/session';
import { apiKey } from '@/lib/api/query-client';
import type {
  Profile,
  SpaceSettings,
} from '@/features/account/model/settingsModel';
import Link from 'next/link';
import { api, type Account as AccountData } from '@/lib/api/client';
import { Account } from '@/features/account/components/Account';
import { ServerSettings } from '@/features/account/components/ServerSettings';
import { Button } from '@/components/ui/button';

export function SettingsEntry({
  space,
  initialTab,
  preview = false,
}: {
  space?: string;
  initialTab?: string;
  preview?: boolean;
}) {
  const local =
    preview || (!!space && !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(space));
  const session = useSession(!local);
  const account = session.account;
  const error = session.error?.message;
  if (local) return <Account space={space} initialTab={initialTab} />;
  if (account?.user)
    return (
      <SettingsLoader
        account={account}
        spaceId={space}
        initialTab={initialTab}
      />
    );
  return (
    <main className="mx-auto max-w-xl space-y-5 p-8">
      <h1 className="text-2xl font-bold">
        {space ? '스페이스 설정' : '내 프로필'}
      </h1>
      {error ? (
        <>
          <p role="alert">{error}</p>
          <Button onClick={() => void session.refetch()}>다시 연결</Button>
        </>
      ) : (
        <p role="status">
          {account
            ? '설정을 확인하려면 로그인해 주세요.'
            : '계정 정보를 불러오고 있어요.'}
        </p>
      )}
      <Link className="block text-primary underline" href="/">
        워크스페이스로 이동
      </Link>
    </main>
  );
}

function SettingsLoader({
  account,
  spaceId,
  initialTab,
}: {
  account: AccountData;
  spaceId?: string;
  initialTab?: string;
}) {
  const product = useProduct();
  const path = spaceId
    ? '/spaces/' + spaceId + '/settings'
    : '/account/profile';
  const query = useQuery({
    queryKey: apiKey(account.user!.id, 'identity', path),
    queryFn: ({ signal }) =>
      api<Profile | SpaceSettings>('identity', path, { signal }),
    staleTime: 0,
  });
  if (!query.data)
    return (
      <main className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-xl font-bold">설정</h1>
        <p role={query.isError ? 'alert' : 'status'}>
          {query.error?.message ?? '설정을 불러오고 있어요.'}
        </p>
        {query.isError && (
          <Button onClick={() => void query.refetch()}>다시 연결</Button>
        )}
        <Link href="/" className="block text-primary">
          워크스페이스로
        </Link>
      </main>
    );
  const content = (
    <>
      {query.isError && (
        <p
          role="alert"
          className="bg-destructive/10 px-6 py-3 text-sm text-destructive"
        >
          설정을 다시 확인하지 못했어요. 입력 내용은 유지됩니다.{' '}
          {query.error.message}
        </p>
      )}
      <ServerSettings
        key={account.user!.id + ':' + (spaceId ?? 'profile')}
        account={account}
        spaceId={spaceId}
        initialTab={initialTab}
        initialProfile={spaceId ? undefined : (query.data as Profile)}
        initialSpace={spaceId ? (query.data as SpaceSettings) : undefined}
      />
    </>
  );
  return product ? (
    <AppFrame
      base={spaceId ? '/spaces/' + spaceId : '/'}
      spaces={product.spaces}
    >
      {content}
    </AppFrame>
  ) : (
    content
  );
}
