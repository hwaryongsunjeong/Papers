'use client';
import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { lmsIdSchema } from '@papers/schemas';
import { Button } from '@/components/ui';
import { PageTitle } from '@/components/common/PageTitle';
import { learningDashboardV2Options } from '../api/dashboard-v2';
import { kstDate, kstTime } from '../utils/live-format';
import { num } from '../utils/format';
import { cardBox } from './ChartCard';
import { LiveLearningError, LiveLearningSkeleton } from './LiveLearningState';
import { LiveLearningTables } from './LiveLearningTables';
import { LiveLearningLogs } from './LiveLearningLogs';

export function LiveLearningDashboard({ principal }: { principal: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const period = params.get('period') === 'd7' ? 'd7' : 'd30';
  const parsed = lmsIdSchema.safeParse(params.get('user_id'));
  const user_id = parsed.success ? parsed.data : undefined;
  const overview = useQuery(learningDashboardV2Options(principal, { period }));
  const dashboard = useQuery(
    learningDashboardV2Options(principal, { period, user_id }),
  );
  const data = dashboard.data;
  const set = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    router.replace(`${pathname}?${next}`, { scroll: false });
  };
  return (
    <div className="flex w-full min-w-0 max-w-[1320px] self-center flex-col gap-6 pb-10 break-keep">
      <header className="space-y-2">
        <PageTitle>학습 로그</PageTitle>
        <p className="text-sm text-muted-foreground">
          매일 오전 9시 이후 전날까지의 학습 기록을 집계해요. 당일 기록은 아래
          원본 로그에서 확인할 수 있어요.
        </p>
      </header>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          집계 기간
          <select
            className="min-h-11 rounded-lg border border-border bg-card px-3"
            value={period}
            onChange={(e) => set('period', e.target.value)}
          >
            <option value="d7">최근 7일</option>
            <option value="d30">최근 30일</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          학습자
          <select
            className="min-h-11 max-w-full rounded-lg border border-border bg-card px-3"
            value={user_id ?? ''}
            onChange={(e) => set('user_id', e.target.value)}
          >
            <option value="">전체 학습자</option>
            {user_id &&
              !overview.data?.learners.some((a) => a.user_id === user_id) && (
                <option value={user_id}>{user_id}</option>
              )}
            {overview.data?.learners.map((a) => (
              <option key={a.user_id} value={a.user_id}>
                {a.name} ({a.user_id})
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="outline"
          disabled={dashboard.isFetching || overview.isFetching}
          onClick={() => {
            void overview.refetch();
            if (user_id) void dashboard.refetch();
          }}
        >
          새로고침
        </Button>
      </div>
      {dashboard.isError ? (
        <LiveLearningError
          error={dashboard.error}
          retrying={dashboard.isFetching}
          onRetry={() => void dashboard.refetch()}
        />
      ) : !data ? (
        <LiveLearningSkeleton />
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {kstDate(data.period.from)} ~{' '}
            {kstDate(new Date(Date.parse(data.period.to) - 1).toISOString())} ·
            한국 시간 기준 · 집계 갱신 {kstTime(data.refreshed_at)}
          </p>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {(
              [
                ['학습 로그', data.totals.logs, '수신한 이벤트 수'],
                ['활동 학습자', data.totals.learners, '기간 내 활동한 학습자'],
                [
                  '영상 조회',
                  data.totals.video_views,
                  '학습자·영상별 중복 제외',
                ],
                ['퀴즈 제출', data.totals.quiz_attempts, '제출 이벤트 수'],
              ] as const
            ).map(([title, count, hint]) => (
              <section key={title} className={`${cardBox} min-w-0 p-5`}>
                <h2 className="text-sm text-muted-foreground">{title}</h2>
                <p className="my-2 text-3xl font-semibold tabular-nums">
                  {num(count)}
                </p>
                <p className="text-xs text-muted-foreground">{hint}</p>
              </section>
            ))}
          </div>
          <LiveLearningTables
            data={data}
            onLearner={(id) => set('user_id', id)}
          />
          <LiveLearningLogs
            key={`${period}:${user_id ?? ''}`}
            principal={principal}
            period={data.period}
            userId={user_id}
          />
        </>
      )}
    </div>
  );
}
