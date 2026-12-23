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
import { ApiError } from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';
import { LiveDateFilter } from './LiveDateFilter';
import { LiveActivity } from './LiveActivity';
import { dateRange, kstDay, presetRange } from '../utils/live-range';
import { KpiRow, InsightStrip } from './KpiCards';
import { cardBox, EmptyNote } from './ChartCard';
import { learningDashboardV2Options } from '../api/dashboard-v2';
import { kstDate, kstTime } from '../utils/live-format';
import { num } from '../utils/format';
import { LiveLearningError, LiveLearningSkeleton } from './LiveLearningState';
import { LiveLearningTables } from './LiveLearningTables';
import { LiveLearningLogs } from './LiveLearningLogs';

export function LiveLearningDashboard({ principal }: { principal: string }) {
  const params = useSearchParams();

  const pathname = usePathname();
  const sampleMode =
    params.get('source') === 'sample' ||
    (!params.has('source') &&
      !['period', 'start', 'end', 'user_id', 'track', 'device'].some((key) =>
        params.has(key),
      ));
  const sampleQuery = useQuery({
    queryKey: [...apiKey(principal, 'document', '/learning-sample')],
    enabled: sampleMode,
    queryFn: ({ signal }) => loadSample(signal),
    staleTime: Infinity,
    retry: false,
    structuralSharing: false,
  });
  const sample =
    sampleMode && !sampleQuery.isError ? sampleQuery.data : undefined;
  const period = params.get('period') === 'd7' ? 'd7' : 'd30';
  const parsed = lmsIdSchema.safeParse(params.get('user_id'));
  const user_id = parsed.success ? parsed.data : undefined;
  const overview = useQuery({
    ...learningDashboardV2Options(principal, { period }),
    enabled: !sampleMode,
  });
  const [today] = useState(() => kstDay(Date.now()));
  const end = params.get('end') ?? '';
  const start = params.get('start') ?? '';
  const custom =
    (!sampleMode || (sample && start >= sample.start && end <= sample.end)) &&
    end <= today &&
    Date.parse(end) - Date.parse(start) < 3660 * 86400000
      ? dateRange(start, end)
      : null;
  const dashboard = useQuery({
    ...learningDashboardV2Options(principal, { period, user_id }),
    enabled: !custom && !sampleMode,
  });
  const fallback =
    !custom &&
    dashboard.error instanceof ApiError &&
    dashboard.error.status === 503 &&
    dashboard.error.code === 'LEARNING_AGGREGATE_NOT_READY';
  const rawOnly = sampleMode || !!custom || fallback;
  const data = rawOnly || dashboard.isError ? undefined : dashboard.data;
  const preset = presetRange(today, period);
  const sampleRange =
    sample &&
    (params.has('period')
      ? presetRange(kstDay(Date.parse(sample.end) + 86400000), period)
      : dateRange(sample.start, sample.end));
  const range =
    custom ?? (sampleMode ? sampleRange : fallback ? preset : data?.period);
  const activity = useQuery({
    queryKey: [
      ...apiKey(principal, 'document', '/v2/dashboards/learning/logs/summary'),
      range?.from,
      range?.to,
      user_id,
      data?.refreshed_at,
    ],
    enabled:
      !sampleMode &&
      !!range &&
      (rawOnly || !dashboard.isError) &&
      (data?.totals.logs ?? 0) <= activityLimit,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!range) throw new Error('기간을 선택해 주세요.');
      const rows = await readLearningRows(
        { from: range.from, to: range.to, user_id },
        signal,
        activityLimit,
      );
      return rows;
    },
  });
  const track = params.get('track') ?? '';
  const device = params.get('device') ?? '';
  const filtered = !!(track || device);
  const from = range?.from,
    to = range?.to;
  const level = sampleMode ? (params.get('level') ?? '') : '';
  const records: ChartRecord[] | undefined = sampleMode
    ? sample?.records
    : activity.isError
      ? undefined
      : activity.data;
  const scoped = useMemo(() => {
    if (!records || !from || !to) return;
    return records.filter(
      (r) =>
        (!sampleMode ||
          (r.event_time >= from &&
            r.event_time < to &&
            (!level || r.difficulty === level))) &&
        (!track || r.track_id === track) &&
        (!device || r.device_os === device),
    );
  }, [records, track, device, from, to, sampleMode, level]);
  const candidates = useMemo(
    () =>
      sampleMode
        ? [...new Set(scoped?.map((r) => r.user_id))]
            .sort()
            .map((id) => ({ id }))
        : [],
    [sampleMode, scoped],
  );
  const summary = useMemo(() => {
    if (!scoped || !from || !to) return;
    return liveActivity(
      sampleMode && user_id
        ? scoped.filter((r) => r.user_id === user_id)
        : scoped,
      from,
      to,
      sampleMode ? 'sample' : 'lms',
    );
  }, [scoped, from, to, sampleMode, user_id]);
  const totals = summary?.totals ?? (filtered ? undefined : data?.totals);
  const error = sampleMode
    ? sampleQuery.error
    : rawOnly
      ? activity.error
      : (dashboard.error ?? (filtered ? activity.error : null));

  const { names, titles, tracks, devices } = useMemo(() => {
    const names = new Map(
      (sampleMode ? undefined : overview.data)?.learners.map((a) => [
        a.user_id,
        a.name,
      ]),
    );
    const titles = new Map(
      (sampleMode ? undefined : overview.data)?.tracks.map((t) => [
        t.track_id,
        t.title,
      ]),
    );
    for (const u of (sampleMode ? undefined : overview.data)?.learners ?? [])
      for (const t of u.progress) titles.set(t.track_id, t.title);
    const tracks = new Set<string>(),
      devices = new Set<string>();
    for (const r of records ?? []) {
      tracks.add(r.track_id);
      devices.add(r.device_os);
      if (!names.has(r.user_id)) names.set(r.user_id, r.user_id);
    }
    if (track) tracks.add(track);
    if (device) devices.add(device);
    return { names, titles, tracks, devices };
  }, [sampleMode, overview.data, records, track, device]);
  const refresh = () => {
    if (sampleMode) {
      void sampleQuery.refetch();
      return;
    }
    void overview.refetch();
    if (!custom && user_id) void dashboard.refetch();
    if (activity.isEnabled) void activity.refetch();
  };
  const average = summary
    ? summary.average
    : user_id
      ? data?.learners[0]?.average_score
      : null;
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
  const reportAvailable =
    !!data?.totals.logs && !filtered && !error && !csvBusy;
  const openReport = (kind: 'lms_summary' | 'lms_parent', userId = user_id) => {
    setReportDialog({ kind, period, userId });
    setReportOpen(true);
  };
  const downloadCsv = async () => {
    if (!range || csvAbort.current) return;
    const controller = new AbortController();
    csvAbort.current = controller;
    setCsvBusy(true);
    try {
      const count = await downloadLiveLearningCsv(
        { from: range.from, to: range.to, user_id },
        controller.signal,
        { track, device },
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
  const started =
    summary?.total ?? data?.tracks.reduce((sum, t) => sum + t.learners, 0) ?? 0;
  const completed =
    summary?.done ?? data?.tracks.reduce((sum, t) => sum + t.completed, 0) ?? 0;
  const source = sampleMode ? 'sample' : 'lms';
  const resetPath = pathname + '?source=' + source;
  const set = (name: string, value: string) => {
    const next = new URLSearchParams(window.location.search);
    next.set('source', source);
    if (value) next.set(name, value);
    else next.delete(name);
    window.history.replaceState(null, '', `${pathname}?${next}`);
  };
  return (
    <div className="@container/learning flex w-full min-w-0 max-w-[1320px] self-center flex-col gap-6 pb-10 break-keep">
      <DashboardHeader
        sourcePicker={
          <FormSelect
            aria-label="데이터 출처"
            value={source}
            onValueChange={(v) =>
              window.history.replaceState(null, '', pathname + '?source=' + v)
            }
            className="h-10 w-44 text-sm font-semibold"
          >
            <option value="sample">천재교육 합성 로그</option>
            <option value="lms">운영 LMS 로그</option>
          </FormSelect>
        }
        periodLabel={
          range
            ? `${kstDate(range.from)} ~ ${kstDate(new Date(Date.parse(range.to) - 1).toISOString())}${totals ? ' · 학습자 ' + num(totals.learners) + '명' : ''}`
            : error
              ? '조회 실패'
              : undefined
        }
        csvAvailable={
          !sampleMode &&
          !!range &&
          !csvBusy &&
          (!!totals?.logs || error instanceof RangeError)
        }
        acts={{
          off: !reportAvailable,
          parentOff: !reportAvailable,
          hint: sampleMode
            ? '운영 LMS 로그를 선택하면 원본 CSV 저장과 보고서 생성을 사용할 수 있어요.'
            : filtered
              ? '강의와 기기 필터를 초기화하면 보고서를 만들 수 있어요.'
              : custom
                ? '보고서는 최근 7일 또는 30일로 생성할 수 있어요.'
                : !totals?.logs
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
        className="flex flex-wrap items-center gap-2 bg-card py-1 @min-[1000px]/learning:sticky @min-[1000px]/learning:top-0 @min-[1000px]/learning:z-20 @min-[1000px]/learning:shadow-[0_-20px_0_0_var(--pb-surface)]"
      >
        {sampleMode ? (
          <LearnerCombobox
            pill
            learners={candidates}
            search={(q) =>
              candidates.filter((a) => a.id.includes(q.trim().toLowerCase()))
            }
            value={user_id ?? null}
            onChange={(v) => set('user_id', v ?? '')}
          />
        ) : (
          <FormSelect
            aria-label="학습자"
            value={user_id ?? ''}
            onValueChange={(v) => set('user_id', v)}
            className="h-10 w-44 bg-transparent text-sm font-medium hover:bg-muted"
          >
            <option value="">전체 학습자 · {num(names.size)}명</option>
            {user_id && !names.has(user_id) && (
              <option value={user_id}>{user_id}</option>
            )}
            {[...names].map(([id, name]) => (
              <option key={id} value={id}>
                {name === id ? id : name + ' (' + id + ')'}
              </option>
            ))}
          </FormSelect>
        )}
        <LiveDateFilter
          key={`${source}:${reset}:${period}:${range?.from}:${range?.to}:${!!custom}`}
          preset={
            custom || (sampleMode && !params.has('period')) ? null : period
          }
          bounds={sample}
          range={range ?? preset}
          onApply={(selection) => {
            const next = new URLSearchParams(window.location.search);
            next.set('source', source);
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
          value={track}
          onValueChange={(v) => set('track', v)}
          className="h-10 w-36 bg-transparent text-sm font-medium hover:bg-muted"
        >
          <option value="">전체 강의명</option>
          {[...tracks].map((id) => (
            <option key={id} value={id}>
              {titles.get(id) ?? id}
            </option>
          ))}
        </FormSelect>
        {sampleMode && (
          <FormSelect
            aria-label="난이도"
            value={level}
            onValueChange={(v) => set('level', v)}
            className="h-10 w-32 bg-transparent text-sm font-medium hover:bg-muted"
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
            window.history.replaceState(null, '', resetPath);
          }}
        >
          <RotateCcw />
          초기화
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="새로고침"
          title="새로고침"
          disabled={
            sampleQuery.isFetching ||
            dashboard.isFetching ||
            overview.isFetching ||
            activity.isFetching
          }
          onClick={refresh}
        >
          <RefreshCw />
        </Button>
        {data && (
          <span className="ml-auto rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900">
            집계 갱신 {kstTime(data.refreshed_at)}
          </span>
        )}
      </div>
      {sample && (
        <p className="m-0 text-xs leading-5 text-muted-foreground">
          천재교육 합성 로그 {num(sample.total)}건 중 유효한 {num(sample.valid)}
          건을 기준으로 집계해요. 보고서 생성과 원본 CSV 저장은 운영 LMS
          로그에서 지원해요.
        </p>
      )}
      {!sampleMode && fallback && (
        <p role="status" className="text-sm text-muted-foreground">
          서버 집계가 준비되지 않아 원본 로그를 표시해요. 강좌 완강률과 보고서
          생성은 집계 후 이용할 수 있어요.
        </p>
      )}
      {!sampleMode && custom && (
        <p className="text-sm text-muted-foreground">
          직접 지정한 기간은 한국 시간으로 종료일 당일까지 포함해요. 강좌
          완강률과 보고서 생성은 최근 7일·30일에서 이용할 수 있어요.
        </p>
      )}
      {!custom && (params.has('start') || params.has('end')) && (
        <p role="alert">날짜 범위가 올바르지 않아 기본 기간을 표시해요.</p>
      )}
      {filtered && (data?.totals.logs ?? 0) > activityLimit ? (
        <p role="alert">
          필터를 적용하려면 기간을 좁히거나 학습자를 선택해 주세요.
        </p>
      ) : error instanceof RangeError ? (
        <p role="alert">
          이 기간의 로그가 {num(activityLimit)}건을 넘어요. 기간이나 학습자를
          좁히거나 CSV로 저장해 주세요.
        </p>
      ) : error ? (
        <LiveLearningError
          error={error}
          retrying={activity.isFetching || dashboard.isFetching}
          onRetry={refresh}
        />
      ) : !range || !totals ? (
        <LiveLearningSkeleton />
      ) : (
        <>
          {data && totals.logs > activityLimit ? (
            <p role="status">
              상세 분석은 최대 {num(activityLimit)}건까지 표시해요. 학습자나
              기간을 좁혀 주세요.
            </p>
          ) : !sampleMode && activity.isError ? (
            <p role="alert">
              세부 활동을 불러오지 못했어요. 새로고침해 주세요.
            </p>
          ) : !summary ? (
            <p role="status">일별 활동을 불러오고 있어요…</p>
          ) : (
            data &&
            !filtered &&
            summary.totals.logs !== data.totals.logs && (
              <p role="status">
                집계 이후 기록이 달라졌어요. 일별 활동과 점수는 원본 로그
                기준이에요.
              </p>
            )
          )}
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
                label: summary ? '콘텐츠 완료율' : '강좌 완강률',
                value: started ? ((completed / started) * 100).toFixed(1) : '—',
                unit: started ? '%' : '',
                foot: `${summary ? '관측' : '시작'} ${num(started)}건 중 완료 ${num(completed)}건`,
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
          {!totals.logs && !summary?.totals.logs && (
            <EmptyNote>
              이 기간에 학습 기록이 없어요. 다른 날짜나 학습자를 선택해 주세요.
            </EmptyNote>
          )}
          {summary && summary.totals.logs > 0 && (
            <LiveActivity
              key={JSON.stringify([
                source,
                from,
                to,
                user_id,
                track,
                device,
                level,
              ])}
              sample={sample}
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
          {!sampleMode && (
            <details className={`${cardBox} p-5`}>
              <summary className="cursor-pointer text-sm font-semibold">
                집계 상세와 원본 로그 확인
              </summary>
              <div className="mt-4 grid gap-4">
                {data && !filtered && (
                  <LiveLearningTables
                    data={data}
                    onLearner={(id) => set('user_id', id)}
                  />
                )}
                <LiveLearningLogs
                  key={`${range.from}:${range.to}:${user_id ?? ''}:${track}:${device}`}
                  principal={principal}
                  track={track}
                  device={device}
                  period={range}
                  userId={user_id}
                />
              </div>
            </details>
          )}
        </>
      )}
    </div>
  );
}
