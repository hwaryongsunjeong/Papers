'use client';
import { useEffect, useRef, useState } from 'react';
import { LiveLearningReportDialog } from './LiveLearningReportDialog';
import { downloadLiveLearningCsv } from '../api/log-csv-v2';
import { toast } from '@/store/toast-store';
import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { lmsIdSchema } from '@papers/schemas';
import { Button, FormSelect } from '@/components/ui';
import { DashboardHeader } from './DashboardHeader';
import { DonutCard } from './PartCharts';
import { ScatterCard } from './ShapeCharts';
import { Avatar } from './LearnerCombobox';
import { KpiRow, InsightStrip } from './KpiCards';
import { ChartCard, ChartGrid, EmptyNote } from './ChartCard';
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
  const [reportDialog, setReportDialog] = useState<{
    kind: 'lms_summary' | 'lms_parent';
    period: 'd7' | 'd30';
    userId?: string;
  } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [csvBusy, setCsvBusy] = useState(false);
  const csvAbort = useRef<AbortController | null>(null);
  useEffect(() => () => csvAbort.current?.abort(), []);
  const openReport = (kind: 'lms_summary' | 'lms_parent') => {
    setReportDialog({ kind, period, userId: user_id });
    setReportOpen(true);
  };
  const downloadCsv = async () => {
    if (!data || csvAbort.current) return;
    const controller = new AbortController();
    csvAbort.current = controller;
    setCsvBusy(true);
    try {
      const count = await downloadLiveLearningCsv(
        { from: data.period.from, to: data.period.to, user_id },
        controller.signal,
      );
      toast.success(`학습 로그 ${num(count)}행을 CSV로 저장했어요.`);
    } catch (error) {
      if (!controller.signal.aborted)
        toast.error(
          error instanceof Error ? error.message : 'CSV를 저장하지 못했어요.',
        );
    } finally {
      if (!controller.signal.aborted) setCsvBusy(false);
      csvAbort.current = null;
    }
  };
  const started = data?.tracks.reduce((sum, t) => sum + t.learners, 0) ?? 0;
  const completed = data?.tracks.reduce((sum, t) => sum + t.completed, 0) ?? 0;
  const set = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    router.replace(`${pathname}?${next}`, { scroll: false });
  };
  return (
    <div className="@container/learning flex w-full min-w-0 max-w-[1320px] self-center flex-col gap-6 pb-10 break-keep">
      <DashboardHeader
        periodLabel={
          data
            ? `${kstDate(data.period.from)} ~ ${kstDate(new Date(Date.parse(data.period.to) - 1).toISOString())} · 학습자 ${num(data.totals.learners)}명`
            : undefined
        }
        acts={{
          off: !data?.totals.logs || dashboard.isError || csvBusy,
          parentOff: !data?.totals.logs || dashboard.isError || csvBusy,
          hint: csvBusy
            ? 'CSV를 준비하고 있어요.'
            : !data?.totals.logs
              ? '학습 로그가 있는 기간을 선택해 주세요.'
              : undefined,
        }}
        onCsv={() => void downloadCsv()}
        onSummary={() => openReport('lms_summary')}
        onParent={() => openReport('lms_parent')}
      />
      {csvBusy && (
        <p role="status" className="text-sm text-muted-foreground">
          학습 로그 CSV를 준비하고 있어요…
        </p>
      )}
      {reportDialog && (
        <LiveLearningReportDialog
          key={JSON.stringify(reportDialog)}
          kind={reportDialog.kind}
          initialPeriod={reportDialog.period}
          initialLearner={reportDialog.userId}
          open={reportOpen}
          onOpenChange={setReportOpen}
        />
      )}
      <div
        role="group"
        aria-label="대시보드 필터"
        className={`${cardBox} sticky top-0 z-20 flex flex-wrap items-center gap-2 p-2.5 shadow-[0_1px_2px_rgb(0_0_0/.04)]`}
      >
        <FormSelect
          aria-label="학습자"
          value={user_id ?? ''}
          onValueChange={(v) => set('user_id', v)}
          className="w-52"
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
        </FormSelect>
        <FormSelect
          aria-label="집계 기간"
          value={period}
          onValueChange={(v) => set('period', v)}
          className="w-44"
        >
          <option value="d7">최근 7일</option>
          <option value="d30">최근 30일</option>
        </FormSelect>
        {['전체 강의명', '전체 난이도', '전체 기기'].map((label) => (
          <FormSelect
            key={label}
            aria-label={label}
            className="w-auto"
            disabled
            value="all"
          >
            <option value="all">{label}</option>
          </FormSelect>
        ))}
        <Button
          variant="ghost"
          size="sm"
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
          <section
            className={`${cardBox} px-5 py-[18px]`}
            aria-label="핵심 발견 (전체 기간)"
          >
            <InsightStrip
              label="핵심 발견 (전체 기간)"
              insights={['활동 추이', '완료 요인', '멈춘 지점'].map(
                (label) => ({
                  label,
                  lead: '집계 준비 중',
                  em: '',
                  tail: '',
                  detail: '분석 데이터가 준비되면 이곳에 표시돼요.',
                }),
              )}
            />
          </section>
          {user_id && (
            <section
              className={`${cardBox} flex flex-wrap items-center gap-3 px-5 py-[18px]`}
            >
              <Avatar text={user_id.slice(-2)} large />
              <h2 className="font-bold">{data.learners[0]?.name ?? user_id}</h2>
              <span className="text-xs text-muted-foreground">
                {user_id} · 활동 등급·선호 기기 집계 준비 중
              </span>
            </section>
          )}
          <KpiRow
            kpis={[
              {
                label: '학습 이벤트',
                value: num(data.totals.logs),
                unit: '건',
                foot: `영상 조회 ${num(data.totals.video_views)}건 · 퀴즈 제출 ${num(data.totals.quiz_attempts)}건`,
              },
              {
                label: '활동 학습자',
                value: num(data.totals.learners),
                unit: '명',
                foot: '선택 기간 활동 학습자',
              },
              {
                label: '완료율',
                value: started ? ((completed / started) * 100).toFixed(1) : '—',
                unit: started ? '%' : '',
                foot: '기간 내 수강 시작 학습자·강좌 기준',
              },
              {
                label: '평균 퀴즈 점수',
                value:
                  user_id && data.learners[0]?.average_score != null
                    ? data.learners[0].average_score.toFixed(1)
                    : '—',
                unit: '',
                foot: user_id
                  ? '점수가 있는 제출 기준'
                  : '전체 점수 집계 준비 중',
              },
            ].map((k) => ({
              ...k,
              delta: null,
              spark: [],
              sparkLabel: '추이 집계 준비 중',
            }))}
          />
          <ChartGrid>
            {(
              [
                ['calendar', '학습 진도 캘린더', 5],
                ['treemap', '강의별 활동 비중', 7],
                ['scatter', '학습량과 성취도', 12],
                ['donut', '강의 완료 현황', 5],
                ['stalled', '완료하지 못한 학습자의 진도', 7],
                ['completed', '완료한 학습자 · 완료 직전 학습자', 12],
                ['activity', '학습 활동량 변화', 7],
                ['rate', '완료율', 5],
                ['scores', '평가 점수 변화', 8],
                ['types', '학습 행동 유형별 분포', 4],
                ['quality', '데이터 품질', 12],
              ] as const
            ).map(([id, title, span]) =>
              id === 'donut' ? (
                <DonutCard
                  key={id}
                  done={completed}
                  total={started}
                  desc="선택 기간에 처음 수강을 시작한 학습자·강좌 기준"
                  unit="명·강좌"
                  note="콘텐츠별 완료율과는 집계 기준이 달라요."
                />
              ) : id === 'scatter' ? (
                <ScatterCard
                  key={id}
                  span={12}
                  points={data.learners.flatMap((a) =>
                    a.average_score === null
                      ? []
                      : [{ x: a.events, y: a.average_score, tip: a.name }],
                  )}
                  desc="학습자별 이벤트 건수와 평균 퀴즈 점수"
                  note="점수가 있는 학습자만 표시하며 상관관계가 원인을 의미하지는 않아요."
                  xLabel="이벤트 건수"
                  unit="학습자"
                  counter="명"
                  label="학습량과 성취도"
                  dot={2.5}
                  opacity={0.35}
                />
              ) : (
                <ChartCard
                  key={id}
                  id={id}
                  title={title}
                  span={span}
                  desc="선택 기간 기준"
                >
                  <div
                    className={`grid place-items-center ${id === 'calendar' || id === 'treemap' ? 'min-h-[364px]' : 'min-h-[260px]'}`}
                  >
                    <EmptyNote>
                      집계 준비 중이에요. 데이터가 준비되면 이곳에 표시돼요.
                    </EmptyNote>
                  </div>
                </ChartCard>
              ),
            )}
          </ChartGrid>
          <details className={`${cardBox} p-5`}>
            <summary className="cursor-pointer text-sm font-semibold">
              집계 상세와 원본 로그 확인
            </summary>
            <div className="mt-4 grid gap-4">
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
            </div>
          </details>
        </>
      )}
    </div>
  );
}
