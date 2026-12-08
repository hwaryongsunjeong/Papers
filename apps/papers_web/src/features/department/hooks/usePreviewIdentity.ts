'use client';
import { useStored } from '@/features/workspace/hooks/useStored';
import {
  normalizeIdentity,
  type DepartmentKey,
  type Role,
} from '@/features/department/utils/identity';

/**
 * 부서·역할 프리뷰 신원. 서버가 없는 화면 단계에서만 쓰며 권한을 대신하지 않는다.
 * 저장된 값이 깨졌거나 규칙에 맞지 않으면 항상 유효한 신원으로 맞춘다.
 */
export function usePreviewIdentity() {
  const [stored, save] = useStored<unknown>('preview-identity', null);
  const identity = normalizeIdentity(stored);
  return {
    identity,
    setRole(role: Role) {
      save(normalizeIdentity({ role, department: identity.department }));
    },
    setDepartment(department: DepartmentKey) {
      save(normalizeIdentity({ role: identity.role, department }));
    },
  };
}
