'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LiveLearningReportDialog } from './LiveLearningReportDialog';
import {
  activityLimit,
  readLearningRows,
  downloadLiveLearningCsv,
} from '../api/log-csv-v2';
import { toast } from '@/store/toast-store';
import { useQuery } from '@tanstack/react-query';
import { LearnerCombobox } from './LearnerCombobox';
import { usePathname, useSearchParams } from 'next/navigation';
import { lmsIdSchema } from '@papers/schemas';
import { Button, FormSelect } from '@/components/ui';
import { DashboardHeader } from './DashboardHeader';
import { loadSample, type ChartRecord } from '../utils/sample';
import { liveActivity } from '../utils/live-activity';
import { RotateCcw, RefreshCw } from 'lucide-react';
import { displayTitle, learnerDisplay } from '../utils/learner-display';
import { apiKey } from '@/lib/api/query-client';
import { LiveDateFilter } from './LiveDateFilter';
import { LiveActivity } from './LiveActivity';
import { dateRange, kstDay, presetRange } from '../utils/live-range';
import { KpiRow, InsightStrip } from './KpiCards';
import { cardBox } from './ChartCard';
import { learningDashboardV2Options } from '../api/dashboard-v2';
import { kstDate, kstTime } from '../utils/live-format';
import { num } from '../utils/format';
import { LiveLearningError, LiveLearningSkeleton } from './LiveLearningState';
export function LiveLearningDashboard({ principal }: { principal: string }) {
  const params = useSearchParams();

  const pathname = usePathname();
  const sampleQuery = useQuery({
    queryKey: [...apiKey(principal, 'document', '/learning-sample')],

    queryFn: ({ signal }) => loadSample(signal),
    staleTime: Infinity,
    retry: false,
    structuralSharing: false,
  });
  const sample = sampleQuery.data;
  const period = params.get('period') === 'd7' ? 'd7' : 'd30';
  const selectedId = params.get('user_id') ?? '';
  const parsed = lmsIdSchema.safeParse(selectedId);
  const archived = /^archive:learner\d+$/.test(selectedId);
  const user_id = archived
    ? selectedId
    : parsed.success
      ? parsed.data
      : undefined;
  const overview = useQuery(learningDashboardV2Options(principal, { period }));
  const [today] = useState(() => kstDay(Date.now()));
  const end = params.get('end') ?? '';
  const start = params.get('start') ?? '';
  const custom =
    end <= today && Date.parse(end) - Date.parse(start) < 3660 * 86400000
      ? dateRange(start, end)
      : null;
  const preset = presetRange(today, period);
  const all = !custom && !params.has('period');
  // DEFAULT: 전체 기간은 보관된 첫 학습일부터 오늘까지다.
  const range =
    custom ?? (all ? sample && dateRange(sample.start, today) : preset);
  const data = overview.data;
  const activity = useQuery({
    queryKey: [
      ...apiKey(principal, 'document', '/v2/dashboards/learning/logs/summary'),
      range?.from,
      range?.to,
      data?.refreshed_at,
    ],
    enabled: !!range,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!range) throw new Error('기간을 선택해 주십시오.');
      const rows = await readLearningRows(
        { from: range.from, to: range.to },
        signal,
        activityLimit,
      );
      return rows;
    },
  });
  const track = params.get('track') ?? '';
  const device = params.get('device') ?? '';
  const level = params.get('level') ?? '';
  const filtered = !!(track || device || level);
  const from = range?.from,
    to = range?.to;
  const records = useMemo(() => {
    if (!from || !to || !sample || !activity.data) return;
    // Keep source dates intact and never assign archived activity to a registered learner.
    const rows: ChartRecord[] = [...activity.data];
    for (const row of sample.records) {
      if (row.event_time >= from && row.event_time < to) rows.push(row);
    }
    return rows;
  }, [sample, activity.data, from, to]);
  const scoped = useMemo(
    () =>
      records?.filter(
        (r) =>
          (!level || r.difficulty === level) &&
          (!track || r.track_id === track) &&
          (!device || r.device_os === device),
      ),
    [records, level, track, device],
  );
  const selected = useMemo(
    () => (user_id ? scoped?.filter((r) => r.user_id === user_id) : scoped),
    [scoped, user_id],
  );
  const includesArchive = selected?.some((r) => r.count !== undefined);
  const archivePeriod = sample && dateRange(sample.start, sample.end);
  const overlapsArchive =
    archivePeriod &&
    from &&
    to &&
    from < archivePeriod.to &&
    to > archivePeriod.from;
  const summary = useMemo(() => {
    if (!selected || !from || !to) return;
    return liveActivity(selected, from, to);
  }, [selected, from, to]);
  const totals = summary?.totals;
  const error = sampleQuery.error ?? activity.error;
  const { names, titles, tracks, devices } = useMemo(() => {
    const names = new Map<string, string>();
    const titles = new Map<string, string>();
    for (const t of data?.tracks ?? [])
      titles.set(t.track_id, displayTitle(t.title));
    for (const u of data?.learners ?? []) {
      names.set(u.user_id, learnerDisplay(u.user_id, u.name));
      for (const t of u.progress) titles.set(t.track_id, displayTitle(t.title));
    }
    const tracks = new Set<string>(),
      devices = new Set<string>();
    for (const r of records ?? []) {
      tracks.add(r.track_id);
      devices.add(r.device_os);
      if (!names.has(r.user_id))
        names.set(r.user_id, learnerDisplay(r.user_id));
    }
    if (track) tracks.add(track);
    if (device) devices.add(device);
    return { names, titles, tracks, devices };
  }, [data, records, track, device]);
  const candidates = useMemo(
    () =>
      [...new Set(scoped?.map((r) => r.user_id))]
        .map((id) => ({ id, name: names.get(id) ?? learnerDisplay(id) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'ko')),
    [scoped, names],
  );
  const refresh = () => {
    void sampleQuery.refetch();
    void overview.refetch();
    if (activity.isEnabled) void activity.refetch();
  };
  const average = summary?.average;
  const [reportDialog, setReportDialog] = useState<{
    kind: 'lms_summary' | 'lms_parent';
    period: 'd7' | 'd30';
    userId?: string;
  } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reset, setReset] = useState(0);
  const [csvBusy, setCsvBusy] = useState(false);
  const csvAbort = useRef<AbortController | null>(null);
  useEffect(() => () => csvAbort.current?.abort(), []);
  const reportIds = useMemo(
    () => new Set(data?.learners.map((a) => a.user_id)),
    [data],
  );
  const canReport = (id: string) => reportIds.has(id);
  const reportAvailable =
    !!totals?.logs &&
    !!data?.totals.logs &&
    !filtered &&
    !custom &&
    !error &&
    !csvBusy &&
    (!user_id || canReport(user_id));
  const openReport = (kind: 'lms_summary' | 'lms_parent', userId = user_id) => {
    setReportDialog({ kind, period, userId });
    setReportOpen(true);
  };
  const downloadCsv = async () => {
    if (!range || includesArchive || archived || csvAbort.current) return;
    const controller = new AbortController();
    csvAbort.current = controller;
    setCsvBusy(true);
    try {
      const count = await downloadLiveLearningCsv(
        { from: range.from, to: range.to, user_id },
        controller.signal,
        { track, device },
      );
      toast.success(`학습 로그 ${num(count)}행을 CSV로 저장했습니다.`);
    } catch (error) {
      if (!controller.signal.aborted)
        toast.error(
          error instanceof Error ? error.message : 'CSV를 저장하지 못했습니다.',
        );
    } finally {
      if (!controller.signal.aborted) setCsvBusy(false);
      csvAbort.current = null;
    }
  };
  const started = summary?.total ?? 0;
  const completed = summary?.done ?? 0;
  const set = (name: string, value: string) => {
    const next = new URLSearchParams(window.location.search);
    next.delete('source');
    if (value) next.set(name, value);
    else next.delete(name);
    window.history.replaceState(null, '', `${pathname}?${next}`);
  };
  return (
    <div className="@container/learning flex w-full min-w-0 max-w-[1320px] self-center flex-col gap-6 pb-10 break-keep">
      <DashboardHeader
        periodLabel={
          range
            ? `${kstDate(range.from)} ~ ${kstDate(new Date(Date.parse(range.to) - 1).toISOString())}${totals ? ' · 학습자 ' + num(totals.learners) + '명' : ''}`
            : error
              ? '조회 실패'
              : undefined
        }
        csvAvailable={
          !includesArchive &&
          !archived &&
          !level &&
          !!range &&
          !csvBusy &&
          (!!totals?.logs || (error instanceof RangeError && !overlapsArchive))
        }
        acts={{
          off: !reportAvailable,
          parentOff: !reportAvailable,
          hint:
            archived || includesArchive
              ? '원본 저장은 개별 기록이 있는 기간에 가능합니다. 보고서는 최근 7일 또는 30일의 등록 학생 기록으로 생성합니다.'
              : filtered
                ? '강의·기기·난이도 필터를 초기화하면 보고서를 만들 수 있습니다.'
                : custom
                  ? '보고서는 최근 7일 또는 30일로 생성할 수 있습니다.'
                  : !totals?.logs
                    ? '학습 로그가 있는 기간을 선택해 주십시오.'
                    : undefined,
        }}
        onCsv={() => void downloadCsv()}
        onSummary={() => openReport('lms_summary')}
        onParent={() => openReport('lms_parent')}
      />
      {csvBusy && (
        <p role="status" className="text-sm text-muted-foreground">
          학습 로그 CSV를 준비 중입니다.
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
        className="flex flex-wrap items-center gap-2 border-b border-border bg-card pt-3 pb-4 @min-[1000px]/learning:sticky @min-[1000px]/learning:top-[-24px] @min-[1000px]/learning:z-20"
      >
        <LearnerCombobox
          pill
          learners={candidates}
          search={(q) =>
            candidates.filter(
              (a) =>
                a.name.includes(q.trim()) ||
                a.id.toLowerCase().includes(q.trim().toLowerCase()),
            )
          }
          value={user_id ?? null}
          onChange={(v) => set('user_id', v ?? '')}
          selectedName={
            user_id
              ? (names.get(user_id) ?? learnerDisplay(user_id))
              : undefined
          }
        />
        <LiveDateFilter
          key={`${reset}:${period}:${range?.from}:${range?.to}:${!!custom}`}
          preset={custom || all ? null : period}
          all={all}
          range={range ?? preset}
          onApply={(selection) => {
            const next = new URLSearchParams(window.location.search);
            next.delete('source');
            next.delete('start');
            next.delete('end');
            if (selection === 'all') next.delete('period');
            else if (typeof selection === 'string')
              next.set('period', selection);
            else {
              next.delete('period');
              next.set('start', selection.start);
              next.set('end', selection.end);
            }
            window.history.replaceState(null, '', `${pathname}?${next}`);
          }}
        />
        <FormSelect
          aria-label="강의"
          wide
          value={track}
          onValueChange={(v) => set('track', v)}
          className="h-10 w-[min(13rem,100%)] bg-transparent text-sm font-medium hover:bg-muted"
        >
          <option value="">전체 강의명</option>
          {[...tracks].map((id) => (
            <option key={id} value={id}>
              {titles.get(id) ?? displayTitle(id)}
            </option>
          ))}
        </FormSelect>
        {(level || records?.some((r) => r.difficulty)) && (
          <FormSelect
            aria-label="난이도"
            value={level}
            onValueChange={(v) => set('level', v)}
            className="h-10 w-28 bg-transparent text-sm font-medium hover:bg-muted"
          >
            <option value="">전체 난이도</option>
            <option value="basic">기초</option>
            <option value="intermediate">중급</option>
            <option value="advanced">고급</option>
          </FormSelect>
        )}
        <FormSelect
          aria-label="기기"
          value={device}
          onValueChange={(v) => set('device', v)}
          className="h-10 w-28 bg-transparent text-sm font-medium hover:bg-muted"
        >
          <option value="">전체 기기</option>
          {[...devices].map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </FormSelect>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setReset((n) => n + 1);
            window.history.replaceState(null, '', pathname);
          }}
        >
          <RotateCcw />
          초기화
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="새로고침"
          title={
            data
              ? `새로고침 · 보고서 기준 ${kstTime(data.refreshed_at)}`
              : '새로고침'
          }
          disabled={
            sampleQuery.isFetching || overview.isFetching || activity.isFetching
          }
          onClick={refresh}
        >
          <RefreshCw
            className={
              activity.isFetching ||
              sampleQuery.isFetching ||
              overview.isFetching
                ? 'motion-safe:animate-spin'
                : undefined
            }
          />
        </Button>
      </div>
      {includesArchive && (
        <p className="m-0 text-xs leading-5 text-muted-foreground">
          가상 학습 기록 포함 · 보고서 생성 대상은 등록 학생의 최근 7일 또는
          30일 기록입니다.
        </p>
      )}
      {!custom && (params.has('start') || params.has('end')) && (
        <p role="alert">날짜 범위가 올바르지 않아 기본 기간을 표시합니다.</p>
      )}
      {error instanceof RangeError ? (
        <p role="alert">
          이 기간의 로그가 {num(activityLimit)}건을 넘습니다. 기간을 좁혀
          주십시오.
        </p>
      ) : error ? (
        <LiveLearningError
          error={error}
          retrying={activity.isFetching || sampleQuery.isFetching}
          onRetry={refresh}
        />
      ) : !range || !totals ? (
        <LiveLearningSkeleton />
      ) : !totals.logs ? (
        <section
          role="status"
          className={`${cardBox} flex flex-col items-center gap-3 px-5 py-10 text-center`}
        >
          <h3 className="m-0 text-base font-semibold">
            조건에 맞는 학습 기록이 없습니다.
          </h3>
          <p className="m-0 text-sm text-muted-foreground">
            {kstDate(range.from)} –{' '}
            {kstDate(new Date(Date.parse(range.to) - 1).toISOString())} · 선택
            기간 내 활동 0건
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setReset((n) => n + 1);
              window.history.replaceState(null, '', pathname);
            }}
          >
            <RotateCcw />
            전체 기록 보기
          </Button>
        </section>
      ) : (
        <>
          {summary && totals.logs > 0 && (
            <section className={`${cardBox} px-5 py-[18px]`}>
              <InsightStrip
                label="핵심 발견"
                periodLabel="선택 기간"
                insights={summary.insights}
              />
            </section>
          )}
          <KpiRow
            kpis={[
              {
                label: '학습 이벤트',
                value: num(totals.logs),
                unit: '건',
                foot: `영상 조회 ${num(totals.video_views)}건 · 퀴즈 제출 ${num(totals.quiz_attempts)}건`,
              },
              {
                label: '활동 학습자',
                value: num(totals.learners),
                unit: '명',
                foot: '선택 기간에 활동한 학습자',
              },
              {
                label: '콘텐츠 완료율',
                value: started ? ((completed / started) * 100).toFixed(1) : '—',
                unit: started ? '%' : '',
                foot: `학습 ${num(started)}건 중 완료 ${num(completed)}건`,
              },
              {
                label: '평균 퀴즈 점수',
                value: average?.toFixed(1) ?? '—',
                unit: average != null ? '점' : '',
                foot: summary
                  ? `점수가 있는 제출 ${num(summary.scored)}건`
                  : '점수가 있는 제출 기준',
              },
            ].map((k, i) => ({
              ...k,
              delta: null,
              spark: summary?.sparks[i] ?? [],
              sparkLabel: k.label + (i === 2 ? ' 주별 추이' : ' 일별 추이'),
            }))}
          />

          {summary && (
            <LiveActivity
              key={JSON.stringify([from, to, user_id, track, device, level])}
              canReport={canReport}
              summary={summary}
              titles={titles}
              names={names}
              onPick={(id) => set('user_id', id)}
              onReport={
                reportAvailable
                  ? (id) => openReport('lms_parent', id)
                  : undefined
              }
            />
          )}
        </>
      )}
    </div>
  );
}
