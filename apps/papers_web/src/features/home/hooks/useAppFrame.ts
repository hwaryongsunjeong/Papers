'use client';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { logoutV2 } from '@/features/auth/api/identity-v2';
import { setIdentitySession } from '@/features/auth/api/session-v2';
import { logout as requestLogout } from '@/features/auth/api/logout';

import { useProduct } from '@/providers/ProductProvider';

import { useSession } from '@/features/auth/api/session';
import { usePathname, useRouter } from 'next/navigation';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import { useStored } from '@/features/workspace/hooks/useStored';

import { navItems, roleName } from '@/features/department/utils/identity';
import { useMediaQuery } from '@/features/home/hooks/use-media-query';
import { usePreviewIdentity } from '@/features/department/hooks/usePreviewIdentity';

const compactQuery = '(max-width: 1440px)';
const previewEmail = { ADMIN: 'admin', LEAD: 'lead', STAFF: 'staff' } as const;
export function useAppFrame({
  children,
  base: previewBase,
  sample: previewSample = false,
}: {
  children: ReactNode;
  /** 이전 스페이스 기반 셸과의 호환용. 메뉴에는 쓰지 않는다. */
  spaces?: readonly { name: string; color: string; id?: string }[];
  base: string;
  sample?: boolean;
  /** 현재 경로로 판단하므로 쓰지 않는다. 기존 호출부 호환용. */
  home?: boolean;
  role?: '임원' | '팀장' | '직원';
}) {
  const product = useProduct();
  const authenticated = useAuthenticatedIdentity();
  const client = useQueryClient();
  const v2Logout = useMutation({
    mutationFn: async () => {
      if (!authenticated) return;
      await logoutV2(authenticated);
      await setIdentitySession(client, null);
    },
    retry: false,
  });
  const session = useSession(false);
  const router = useRouter();
  const logoutMutation = useApiMutation({
    mutationFn: async (_: void, csrf) => {
      await requestLogout(csrf);
      await session.refresh();
    },
    errorToast: false,
  });
  const logoutError =
    v2Logout.error?.message ?? logoutMutation.error?.message ?? '';
  async function logout() {
    if (authenticated) {
      if (v2Logout.isPending) return;
      try {
        await v2Logout.mutateAsync();
        router.replace('/login');
      } catch {
        /* visible error */
      }
      return;
    }
    if (!product || logoutMutation.isPending) return;
    try {
      await logoutMutation.mutateAsync();
      router.push('/');
    } catch {
      /* The mutation keeps the request error visible in the shell. */
    }
  }
  const path = usePathname();
  const { identity } = usePreviewIdentity();
  const items = navItems(identity);
  const home = path === '/' || path === '/preview/home';
  const sample = product ? false : previewSample;
  const base = product
    ? product.space
      ? `/spaces/${product.space.id}`
      : '/spaces/new'
    : previewBase;
  const narrow = useMediaQuery(compactQuery);
  const [preferredCompact, setPreferredCompact] = useStored<boolean | null>(
    'sidebar-compact',
    null,
  );
  const compact =
    (product ? product.preferences.compact : preferredCompact) ?? narrow;
  const [opened, setOpened] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [savedProfile] = useStored(
    `v8-profile-${identity.role}-${identity.department}`,
    { name: '', email: '' },
  );
  const profile = (authenticated
    ? { name: authenticated.user.name, email: authenticated.user.login_id }
    : product?.account.user) ?? {
    name: savedProfile.name || roleName[identity.role],
    email: savedProfile.email || `${previewEmail[identity.role]}@example.com`,
  };
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    main.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [path]);
  const isActive = (href: string) =>
    href === '/' ? home : path === href || path.startsWith(href + '/');
  return {
    children,
    product,
    authenticated,
    session,
    router,
    logoutError,
    logout,
    path,
    identity,
    items,
    home,
    sample,
    base,
    narrow,
    preferredCompact,
    setPreferredCompact,
    compact,
    opened,
    setOpened,
    mobileMenu,
    setMobileMenu,
    profile,
    main,
    isActive,
  };
}
export type AppFrameState = ReturnType<typeof useAppFrame>;
