// 프리뷰 전용 조회 옵션. 운영 집계/원본 로그는 dashboard-v2.ts에서 공유 계약으로 조회한다.
import {
  queryOptions,
  type QueryKey,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { previewLearning } from '../__fixtures__/previewLearning';
import {
  learnerDetailsSchema,
  learningDashboardSchema,
  type LearnerDetails,
  type LearningDashboardData,
} from '../schemas/learning';

// 프리뷰 쿼리의 키 타입을 공통 훅이 받을 수 있도록 넓힌다.
type LearningQuery<T> = UseQueryOptions<T, Error, T, QueryKey>;
const widen = <T, K extends QueryKey>(
  options: UseQueryOptions<T, Error, T, K>,
) => options as unknown as LearningQuery<T>;

export const learningPaths = {
  dashboard: '/learning/dashboard',
  learnerDetails: '/learning/learner-details',
} as const;

/** 프리뷰 화면 상태 확인용(?preview=loading|error|empty). 프리뷰 모드에서만 읽는다. */
export type PreviewState = 'ready' | 'loading' | 'error' | 'empty';
export type LearningScope =
  | { mode: 'preview'; identity: string; state: PreviewState }
  | { mode: 'server'; userId: string };

export type PreviewScope = Extract<LearningScope, { mode: 'preview' }>;

const never = () => new Promise<never>(() => {});
const emptyDashboard = (
  data: LearningDashboardData,
): LearningDashboardData => ({
  overview: {
    ...data.overview,
    meta: { ...data.overview.meta, totalLogs: 0, learners: 0 },
    weeklyLearners: data.overview.weeklyLearners.map(() => 0),
    cells: [],
    daily: { cells: [], learners: data.overview.daily.learners.map(() => 0) },
  },
  learners: [],
});

async function previewDashboard(state: PreviewState) {
  if (state === 'loading') return never();
  if (state === 'error') throw new Error('학습 로그를 불러오지 못했어요.');
  const data = previewLearning().dashboard;
  return learningDashboardSchema.parse(
    state === 'empty' ? emptyDashboard(data) : data,
  );
}

export function learningDashboardQuery(
  scope: PreviewScope,
): LearningQuery<LearningDashboardData> {
  return widen(
    queryOptions({
      queryKey: [
        'preview',
        scope.identity,
        'learning',
        learningPaths.dashboard,
        scope.state,
      ] as const,
      queryFn: () => previewDashboard(scope.state),
      staleTime: Infinity,
      retry: false,
    }),
  );
}

export function learnerDetailsQuery(
  scope: PreviewScope,
): LearningQuery<LearnerDetails> {
  return widen(
    queryOptions({
      queryKey: [
        'preview',
        scope.identity,
        'learning',
        learningPaths.learnerDetails,
      ] as const,
      queryFn: async () =>
        learnerDetailsSchema.parse(previewLearning().details),
      staleTime: Infinity,
    }),
  );
}
