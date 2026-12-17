'use client';
import { useSyncExternalStore } from 'react';
import { useStored } from '@/features/workspace/hooks/useStored';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  normalizeIdentity,
  type DepartmentKey,
  type Role,
} from '@/features/department/utils/identity';

const subscribeReady = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

/**
 * 부서·역할 프리뷰 신원. 서버가 없는 화면 단계에서만 쓰며 권한을 대신하지 않는다.
 * 저장된 값이 깨졌거나 규칙에 맞지 않으면 항상 유효한 신원으로 맞춘다.
 */
function changeIdentity(action: () => void) {
  if (
    window.dispatchEvent(
      new CustomEvent('papers:before-navigation', {
        cancelable: true,
        detail: action,
      }),
    )
  )
    action();
}

export function usePreviewIdentity() {
  const session = useAuthenticatedIdentity();
  const [stored, save] = useStored<unknown>('preview-identity', null);
  const identity = session
    ? { role: session.user.role, department: session.user.department_key }
    : normalizeIdentity(stored);
  const ready = useSyncExternalStore(subscribeReady, clientReady, serverReady);
  return {
    identity,
    authenticated: !!session,
    ready,
    setRole(role: Role) {
      if (session) return;
      changeIdentity(() =>
        save(normalizeIdentity({ role, department: identity.department })),
      );
    },
    setDepartment(department: DepartmentKey) {
      if (session) return;
      changeIdentity(() =>
        save(normalizeIdentity({ role: identity.role, department })),
      );
    },
  };
}
