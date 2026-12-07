'use client';
import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useMustChangePassword } from '@/features/auth/model/useMustChangePassword';
import { canAccess, passwordGuardExempt } from '../model/access';
import { accessDeniedText, setAccessNotice } from '../model/accessNotice';
import { usePreviewIdentity } from '../model/usePreviewIdentity';

const subscribe = () => () => {};

/**
 * 기획서 v7 5장 라우팅 규칙의 화면 가드.
 * 1) 임시 비밀번호 상태면 비밀번호 변경 화면으로 보낸다.
 * 2) 역할·부서에 맞지 않는 주소는 홈으로 보내고 토스트를 띄운다.
 * 실제 권한은 API에서 검사한다. 이 가드는 버튼 숨김과 같은 화면 장치다.
 */
export function RouteGuard({ children }: { children: ReactNode }) {
  // 하이드레이션 첫 렌더는 서버 기본값으로 그려지므로, 저장된 신원을 읽은 뒤에만 판단한다.
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const path = usePathname();
  const router = useRouter();
  const { identity } = usePreviewIdentity();
  const [mustChange] = useMustChangePassword();
  const redirect =
    mustChange && !passwordGuardExempt(path)
      ? '/change-password'
      : canAccess(identity, path)
        ? null
        : '/';
  useEffect(() => {
    if (!ready || !redirect) return;
    if (redirect === '/') setAccessNotice(accessDeniedText);
    router.replace(redirect);
  }, [ready, redirect, router]);
  return ready && redirect ? null : children;
}
