'use client';
import type { ReactNode } from 'react';
import { SkeletonState } from '@/components/common/LoadingState';
import { StatusPanel } from '@/components/common/StatusPanel';
import { usePreviewIdentity } from '@/features/department/hooks/usePreviewIdentity';

/**
 * 강좌 로그는 서비스팀 직원·팀장만 연다 (기획서 v8 권한표 기본값).
 * 프리뷰 신원 기준 화면 숨김이며, API가 생기면 서버에서도 같은 규칙을 검사한다.
 */
export function ServiceGate({ children }: { children: ReactNode }) {
  const { identity, ready } = usePreviewIdentity();
  if (!ready) return <SkeletonState />;
  if (identity.department !== 'service' || identity.role === 'ADMIN')
    return (
      <StatusPanel
        restricted
        title="강좌 로그는 서비스팀 화면이에요"
        description="서비스팀 직원과 팀장이 강좌별 학습 흐름과 후기를 분석하는 곳이에요."
      />
    );
  return children;
}
