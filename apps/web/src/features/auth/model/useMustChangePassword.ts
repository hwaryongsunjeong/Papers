'use client';
import { useStored } from '@/features/workspace/model/useStored';

/**
 * 화면 단계의 must_change_password 상태 (세션 저장소의 프리뷰 값).
 * 서버 연동 뒤에는 세션 응답의 값과 서버 검사로 바꾼다 (기획서 v7 5장).
 */
export function useMustChangePassword() {
  return useStored<boolean>('must-change-password', false);
}
