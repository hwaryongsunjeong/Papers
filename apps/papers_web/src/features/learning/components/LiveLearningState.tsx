import { Button } from '@/components/ui';
import { Shape } from '@/components/common/skeletons/Primitives';
import { ApiError } from '@/lib/api/client';
import { cardBox } from './ChartCard';

export function LiveLearningError({
  error,
  onRetry,
  retrying = false,
}: {
  error: Error;
  onRetry: () => void;
  retrying?: boolean;
}) {
  const code = error instanceof ApiError ? error.code : '';
  const forbidden = error instanceof ApiError && error.status === 403;
  const message = forbidden
    ? '학습 로그는 서비스팀 직원·팀장만 조회할 수 있어요.'
    : error instanceof ApiError && error.status === 401
      ? '로그인이 만료됐어요. 다시 로그인해 주세요.'
      : code === 'LEARNING_AGGREGATE_NOT_READY'
        ? '학습 로그 집계를 준비하고 있어요. 잠시 후 다시 확인해 주세요.'
        : '학습 로그를 불러오지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.';
  return (
    <div
      role="alert"
      className={`${cardBox} grid justify-items-center gap-3 p-8 text-center`}
    >
      <p>{message}</p>
      <Button variant="outline" onClick={onRetry} disabled={retrying}>
        {retrying ? '확인 중…' : '다시 시도'}
      </Button>
    </div>
  );
}

export function LiveLearningSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="학습 집계를 불러오고 있어요"
      className="flex flex-col gap-4"
    >
      <Shape className="h-[118px] w-full rounded-xl" />
      <Shape className="h-[116px] w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 @min-[1000px]/learning:grid-cols-12">
        <Shape className="h-[420px] rounded-xl @min-[1000px]/learning:col-span-5" />
        <Shape className="h-[420px] rounded-xl @min-[1000px]/learning:col-span-7" />
      </div>
    </div>
  );
}
