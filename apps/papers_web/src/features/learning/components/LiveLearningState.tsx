import { Button } from '@/components/ui';
import { LoaderCircle } from 'lucide-react';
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
    ? '학습 로그는 서비스팀 직원·팀장만 조회할 수 있습니다.'
    : error instanceof ApiError && error.status === 401
      ? '로그인이 만료됐습니다. 다시 로그인해 주십시오.'
      : code === 'LEARNING_AGGREGATE_NOT_READY'
        ? '학습 로그 집계를 준비 중입니다. 잠시 후 다시 확인해 주십시오.'
        : '학습 로그를 불러오지 못했습니다. 연결 상태를 확인하고 다시 시도해 주십시오.';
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
      role="status"
      aria-busy="true"
      className="flex min-h-64 items-center justify-center gap-3 text-sm text-muted-foreground"
    >
      <LoaderCircle
        className="size-6 text-primary motion-safe:animate-spin"
        aria-hidden
      />
      학습 기록을 불러오는 중입니다.
    </div>
  );
}
