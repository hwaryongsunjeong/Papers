// 학습 로그 대시보드 조회 옵션.
// 집계 응답은 필터와 무관한 전체 기간 값이고, 필터(기간·트랙·난이도·기기·학습자)는 화면에서 나눠 계산한다.
// 그래서 키에는 사용자와 조회 범위(경로·프리뷰 상태)만 들어간다. 서버에서 필터를 받게 되면 경로에 넣어 키에 포함한다.
import {
  queryOptions,
  type QueryKey,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { privateQueryOptions } from '@/lib/api/query-options';
import { previewLearning } from '../__fixtures__/previewLearning';
import {
  learnerDetailsSchema,
  learningDashboardSchema,
  type LearnerDetails,
  type LearningDashboardData,
} from '../schemas/learning';

// 서버·프리뷰 두 옵션은 키 모양이 달라 하나의 useQuery에 넘길 수 없다.
// 두 queryFn 모두 키를 읽지 않으므로 키 타입만 QueryKey로 넓힌다.
type LearningQuery<T> = UseQueryOptions<T, Error, T, QueryKey>;
const widen = <T, K extends QueryKey>(
  options: UseQueryOptions<T, Error, T, K>,
) => options as unknown as LearningQuery<T>;

// DEFAULT: 학습 로그 API 계약은 contracts/specs/document.md의
// GET /v2/dashboards/learning(`[설계 필요]` 초안)이다. 기간 값·응답 모양이 이 화면과 달라
// 계약을 맞추기 전에는 서버 모드에서 요청하지 않는다. 차이는 contract-needs 문서 참고.
export const LEARNING_API_READY = false;
export const learningPaths = {
  dashboard: '/learning/dashboard',
  learnerDetails: '/learning/learner-details',
} as const;

/** 프리뷰 화면 상태 확인용(?preview=loading|error|empty). 프리뷰 모드에서만 읽는다. */
export type PreviewState = 'ready' | 'loading' | 'error' | 'empty';
export type LearningScope =
  | { mode: 'preview'; identity: string; state: PreviewState }
  | { mode: 'server'; userId: string };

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
  scope: LearningScope,
): LearningQuery<LearningDashboardData> {
  if (scope.mode === 'server')
    return widen(
      privateQueryOptions({
        userId: scope.userId,
        service: 'document',
        path: learningPaths.dashboard,
        schema: learningDashboardSchema,
      }),
    );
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
  scope: LearningScope,
): LearningQuery<LearnerDetails> {
  if (scope.mode === 'server')
    return widen(
      privateQueryOptions({
        userId: scope.userId,
        service: 'document',
        path: learningPaths.learnerDetails,
        schema: learnerDetailsSchema,
      }),
    );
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
