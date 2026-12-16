'use client';
import { useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useProduct } from '@/providers/ProductProvider';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { usePreviewIdentity } from '@/features/department/hooks/usePreviewIdentity';
import {
  LEARNING_API_READY,
  learnerDetailsQuery,
  learningDashboardQuery,
  type LearningScope,
  type PreviewState,
} from '../api/learning';
import {
  applyFilter,
  filterToQuery,
  parseFilter,
  type LearningFilter,
} from '../utils/filters';
import { calendarOf } from '../utils/format';

const previewStates: PreviewState[] = ['loading', 'error', 'empty'];

/**
 * 누가 어떤 데이터로 보는지. 프리뷰 신원은 화면만 가르며 권한을 대신하지 않는다.
 * 실제 권한(서비스팀 직원·팀장만, 대표 제외)은 서버 API가 검사해야 한다.
 */
export function useLearningScope() {
  const product = useProduct();
  const session = useAuthenticatedIdentity();
  const { identity, ready } = usePreviewIdentity();
  const params = useSearchParams();
  // 기획서 v8: 학습 로그 대시보드는 서비스팀 전용이고 대표는 쓰지 않는다.
  // 로그인 세션이 있으면 identity는 세션의 역할·부서다.
  const allowed =
    identity.role !== 'ADMIN' && identity.department === 'service';
  // 로그인 세션(실서비스)은 프리뷰 데이터로 돌아가지 않는다(?preview= 값도 쓰지 않는다)
  if (session) {
    const scope: LearningScope = { mode: 'server', userId: session.user.id };
    return { scope, ready: true, allowed, available: LEARNING_API_READY };
  }
  if (product) {
    const scope: LearningScope = {
      mode: 'server',
      userId: product.account.user?.id ?? 'anonymous',
    };
    return { scope, ready: true, allowed: true, available: LEARNING_API_READY };
  }
  const raw = params.get('preview') as PreviewState | null;
  const scope: LearningScope = {
    mode: 'preview',
    identity: `${identity.role}:${identity.department}`,
    state: raw && previewStates.includes(raw) ? raw : 'ready',
  };
  return { scope, ready, allowed, available: true };
}

/** 집계 데이터와 (따로 늦게 오는) 학습자 상세 기록 */
export function useLearningData(scope: LearningScope, enabled: boolean) {
  const dashboard = useQuery({ ...learningDashboardQuery(scope), enabled });
  const details = useQuery({
    ...learnerDetailsQuery(scope),
    enabled: enabled && dashboard.isSuccess,
  });
  return { dashboard, details };
}

/** 필터의 원본은 URL이다. 데이터가 오기 전에는 null */
export function useLearningFilter(
  data: ReturnType<typeof useLearningData>['dashboard']['data'],
) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  return useMemo(() => {
    if (!data) return null;
    const cal = calendarOf(data.overview);
    const filter = parseFilter(
      new URLSearchParams(params),
      data.overview,
      data.learners,
    );
    const set = (change: Partial<LearningFilter>) => {
      const next = new URLSearchParams(
        filterToQuery(applyFilter(filter, change), cal.lastWeek),
      );
      // 프리뷰 상태 확인용 값은 유지한다
      const preview = params.get('preview');
      if (preview) next.set('preview', preview);
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    };
    return { filter, cal, set };
  }, [data, params, pathname, router]);
}
