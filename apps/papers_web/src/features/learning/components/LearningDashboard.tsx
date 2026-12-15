'use client';
// 학습 로그 대시보드 (기획서 v8 "학습 로그 대시보드와 문서 생성").
import { useMemo, useState } from 'react';
import { Download, FileStack, Mail } from 'lucide-react';
import { Button } from '@/components/ui';
import { StatusPanel } from '@/components/common/StatusPanel';
import { toast } from '@/store/toast-store';
import { useElementSize } from '../hooks/useElementSize';
import {
  downloadLearningCsv,
  useCreateLearningDocument,
} from '../hooks/useLearningActions';
import {
  useLearningData,
  useLearningFilter,
  useLearningScope,
} from '../hooks/useLearningDashboard';
import type { LearningDocumentRequest } from '../api/documents';
import {
  effectiveFilter,
  learnersInFilter,
  learningActionsState,
} from '../utils/filters';
import { LEVEL_KEYS, LEVEL_NAMES, num, pct } from '../utils/format';
import { rangeLogCount } from '../utils/learner';
import { overviewModel } from '../utils/overview';
import { EmptyNote, cardBox } from './ChartCard';
import { LearnerView } from './LearnerView';
import { LearningFilters } from './LearningFilters';
import { ParentReportDialog, SummaryDialog } from './LearningDialogs';
import { LearningSkeleton } from './LearningSkeleton';
import { OverviewView } from './OverviewView';

type DialogState = {
  kind: 'summary' | 'parent';
  learner: string | null;
  key: number;
} | null;

export function LearningDashboard() {
  const { scope, ready, allowed, available } = useLearningScope();
  const { dashboard, details } = useLearningData(
    scope,
    ready && allowed && available,
  );
  const state = useLearningFilter(dashboard.data);
  const [rootRef, size] = useElementSize<HTMLDivElement>();
  const [dialog, setDialog] = useState<DialogState>(null);
  const mutation = useCreateLearningDocument();
  const data = dashboard.data;
  const model = useMemo(
    () =>
      data && state
        ? overviewModel(data.overview, data.learners, state.filter, state.cal)
        : null,
    [data, state],
  );

  // 프리뷰 신원으로 화면만 가른다. 실제 권한은 서버 API가 검사해야 한다(계약 필요 문서).
  if (!allowed)
    return (
      <StatusPanel
        restricted
        title="학습 로그"
        description="학습 로그 대시보드는 서비스팀 직원·팀장만 쓸 수 있어요."
      />
    );
  if (!available)
    return (
      <StatusPanel
        title="학습 로그를 연결하고 있어요"
        description="학습 로그 집계 API가 아직 준비되지 않았어요. 연결되면 이 화면에서 바로 볼 수 있어요."
      />
    );

  const action = {
    pending: mutation.isPending,
    create: (request: LearningDocumentRequest, done: () => void) =>
      mutation.mutate(request, { onSuccess: done }),
  };
  const f = state?.filter;
  const learner =
    data && f?.learner
      ? data.learners.find((a) => a.id === f.learner)
      : undefined;
  const empty = !!model?.empty && !learner;
  // 화면·CSV·통합본이 함께 쓰는 필터(학습자를 고르면 기기는 전체)와 그 범위의 로그 수
  const ef = f && effectiveFilter(f);
  const logs =
    data && state && model
      ? rangeLogCount(
          data.overview,
          details.data,
          state.filter,
          state.cal,
          model,
        )
      : null;
  const { off, parentOff, hint: offHint } = learningActionsState({
    hasData: !!data,
    ready: ready && logs != null,
    empty: logs === 0,
    learnerSelected: !!learner,
  });
  // 통합본은 만들기를 누를 때도 범위에 로그가 있는지 다시 확인한다(기획서 v8: 로그 1건 이상)
  const summaryAction = {
    ...action,
    create: (request: LearningDocumentRequest, done: () => void) =>
      off
        ? toast.error(
            '선택한 범위에 학습 로그가 없어 통합본을 만들 수 없어요.',
          )
        : action.create(request, done),
  };
  const openDialog = (kind: 'summary' | 'parent', id: string | null = null) =>
    setDialog({ kind, learner: id, key: Date.now() });
  const pickLearner = (id: string) => {
    state?.set({ learner: id });
    document.querySelector('main[data-app-main]')?.scrollTo({
      top: 0,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  };

  return (
    <div
      ref={rootRef}
      className="@container/learning flex w-full self-center max-w-[1320px] flex-col gap-4 break-keep"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
            서비스팀 <span aria-hidden>/</span>
            <b className="font-medium text-secondary-foreground">학습 로그</b>
          </p>
          <h1>학습 로그 대시보드</h1>
          <p className="mt-1.5 text-muted-foreground">
            {data
              ? `${data.overview.tracks.length}개 트랙 · 콘텐츠 ${num(data.overview.meta.contents)}개 · 학습자 ${num(data.overview.meta.learners)}명 · ${cardPeriod(data.overview.weeks)}`
              : '학습 로그를 불러오고 있어요…'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={off}
            title={offHint}
            onClick={() => {
              if (!state) return;
              const rows = downloadLearningCsv(state.filter, state.cal);
              toast.info(
                `현재 범위의 로그 ${num(rows)}행을 CSV로 저장했어요. 프리뷰라 가짜 로그예요.`,
              );
            }}
          >
            <Download aria-hidden />
            CSV 저장
          </Button>
          <Button
            variant="outline"
            disabled={off}
            title={offHint}
            onClick={() => openDialog('summary')}
          >
            <FileStack aria-hidden />
            통합본 문서
          </Button>
          <Button
            disabled={parentOff}
            title={parentOff ? offHint : undefined}
            onClick={() => openDialog('parent', f?.learner ?? null)}
          >
            <Mail aria-hidden />
            학부모용 문서 만들기
          </Button>
        </div>
      </div>

      {dashboard.isError ? (
        <section
          role="alert"
          className={`${cardBox} grid justify-items-center gap-3 px-6 py-16 text-center`}
        >
          <h2>학습 로그를 불러오지 못했어요.</h2>
          <p className="text-muted-foreground">잠시 후 다시 시도해 주세요.</p>
          <Button variant="outline" onClick={() => dashboard.refetch()}>
            다시 시도
          </Button>
        </section>
      ) : !ready || !data || !state || !model ? (
        <LearningSkeleton />
      ) : (
        <>
          <LearningFilters
            overview={data.overview}
            learners={data.learners}
            filter={state.filter}
            cal={state.cal}
            trust={
              learner
                ? {
                    text: `${learner.id} 기준`,
                    tip: '모든 차트가 이 학습자의 기록만으로 그려져요.',
                  }
                : {
                    text: `데이터 신뢰도 ${pct(model.reliability)}`,
                    tip: `선택 기간에서 문제가 있는 로그 ${num(model.bad)}건을 뺀 비율이에요.`,
                  }
            }
            onChange={state.set}
          />
          {empty ? (
            <section className="grid justify-items-center gap-1.5 rounded-xl border border-dashed border-border bg-card px-6 py-[72px] text-center">
              <h2>아직 배달된 학습 로그가 없어요.</h2>
              <p className="text-muted-foreground">
                미니 LMS에서 강좌를 들어 보세요.
              </p>
            </section>
          ) : learner ? (
            details.data ? (
              <LearnerView
                overview={data.overview}
                details={details.data}
                learner={learner}
                filter={state.filter}
                cal={state.cal}
                onFilter={state.set}
              />
            ) : (
              <section className={`${cardBox} px-6 py-16 text-center`}>
                <EmptyNote>
                  {details.isError
                    ? '학습자 기록을 불러오지 못했어요. 새로고침해 주세요.'
                    : '학습자 기록을 불러오고 있어요…'}
                </EmptyNote>
              </section>
            )
          ) : (
            <OverviewView
              overview={data.overview}
              learners={data.learners}
              details={details.data}
              detailsFailed={details.isError}
              model={model}
              filter={state.filter}
              cal={state.cal}
              wide={size.width >= 1000}
              onPickLearner={pickLearner}
              onReport={(id) => openDialog('parent', id)}
            />
          )}
          <p className="text-xs text-muted-foreground">
            화면 미리보기 · 모든 숫자와 학습자는 화면 확인용 가짜
            데이터예요(로그 {num(data.overview.meta.totalLogs)}건, 콘텐츠 단위
            집계). 문서는 실제로 저장되지 않아요.
          </p>
          <SummaryDialog
            key={'s' + (dialog?.key ?? 0)}
            open={dialog?.kind === 'summary'}
            onOpenChange={(open) => !open && setDialog(null)}
            range={state.cal.rangeText(state.filter.from, state.filter.to)}
            scope={[
              ef?.learner ?? '전체 학습자',
              ef?.track ?? '전체 강의명',
              ef?.level
                ? LEVEL_NAMES[LEVEL_KEYS.indexOf(ef.level)]
                : '전체 난이도',
              ef?.device ?? '전체 기기',
            ].join(' · ')}
            logs={logs ?? 0}
            action={summaryAction}
          />
          <ParentReportDialog
            key={'p' + (dialog?.key ?? 0)}
            open={dialog?.kind === 'parent'}
            onOpenChange={(open) => !open && setDialog(null)}
            initial={dialog?.learner ?? null}
            overview={data.overview}
            learners={data.learners}
            search={(q) =>
              learnersInFilter(data.learners, data.overview, state.filter, q)
            }
            details={details.data}
            cal={state.cal}
            action={action}
          />
        </>
      )}
    </div>
  );
}

/** 'YYYY-MM-DD' 기간 → '2025.01–02' */
function cardPeriod(weeks: readonly { start: string; end: string }[]) {
  const [y, m1] = weeks[0].start.split('-');
  const [, m2] = weeks.at(-1)!.end.split('-');
  return m1 === m2 ? `${y}.${m1}` : `${y}.${m1}–${m2}`;
}
