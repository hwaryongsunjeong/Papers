'use client';
// 전체 학습자 보기: 핵심 발견 → KPI → 12열 차트 그리드.
import { useMemo, useState } from 'react';
import type {
  LearnerDetails,
  LearnerSummary,
  LearningOverview,
} from '../schemas/learning';
import { ACTIVITY_UNITS, type ActivityUnit } from '../utils/charts';
import {
  completedLearners,
  dailyScorePoints,
  learnerScatter,
  learnersByDay,
  nearCompleteRows,
} from '../utils/details';
import { learnersInFilter, type LearningFilter } from '../utils/filters';
import { num, pct, type LearningCalendar } from '../utils/format';
import { dimensionOf, type OverviewModel } from '../utils/overview';
import { ActivityChart } from './ActivityChart';
import { TypeBarsCard } from './BarCharts';
import {
  ChartCard,
  ChartGrid,
  EmptyNote,
  Note,
  Segmented,
  cardBox,
} from './ChartCard';
import { StalledCard } from './ColumnCharts';
import { CompletionListsCard, DataQualityCard } from './CompletionLists';
import { InsightStrip, KpiRow } from './KpiCards';
import { ScoreChart } from './LineCharts';
import { ProgressCalendarCard } from './ProgressCalendar';
import { RateChart } from './RateChart';
import { DonutCard, TreemapCard } from './PartCharts';
import { ScatterCard } from './ShapeCharts';

const loading = <EmptyNote>학습자 기록을 불러오고 있어요…</EmptyNote>;
const detailsError = (
  <EmptyNote>학습자 기록을 불러오지 못했어요. 새로고침해 주세요.</EmptyNote>
);

export function OverviewView({
  overview: ov,
  learners,
  details,
  detailsFailed,
  model,
  filter: f,
  cal,
  wide,
  onPickLearner,
  onReport,
}: {
  overview: LearningOverview;
  learners: readonly LearnerSummary[];
  details: LearnerDetails | undefined;
  detailsFailed: boolean;
  model: OverviewModel;
  filter: LearningFilter;
  cal: LearningCalendar;
  wide: boolean;
  onPickLearner: (id: string) => void;
  onReport: (id: string) => void;
}) {
  const [unit, setUnit] = useState<ActivityUnit>('day');
  const dm = useMemo(() => dimensionOf(ov, f), [ov, f]);
  const range = cal.rangeText(f.from, f.to);
  const inFilter = useMemo(
    () => learnersInFilter(learners, ov, f),
    [learners, ov, f],
  );
  const derived = useMemo(() => {
    if (!details) return null;
    const everyone = learnersInFilter(learners, ov, {
      ...f,
      from: 0,
      to: cal.lastWeek,
    });
    return {
      dayScores: dailyScorePoints(details, everyone, f, dm, cal),
      scatter: learnerScatter(details, inFilter, f, dm, cal),
      completed: completedLearners(details, inFilter, f, dm, cal),
      byDay: learnersByDay(details, cal.days),
    };
  }, [details, learners, ov, f, dm, cal, inFilter]);
  const pending = detailsFailed ? detailsError : loading;
  const filtered = f.track || f.level || f.device;
  const trackNote =
    '강의 필터는 이 차트에 적용되지 않아요(난이도·기기 필터는 적용).';
  return (
    <>
      <section
        aria-label="핵심 발견 (전체 기간)"
        className={`${cardBox} px-5 py-[18px]`}
      >
        <InsightStrip insights={model.insights} label="핵심 발견 (전체 기간)" />
      </section>
      <KpiRow kpis={model.kpis} />
      <ChartGrid>
        <ProgressCalendarCard
          values={model.calendar.learners}
          d0={model.calendar.d0}
          cal={cal}
          activeDays={ov.daily.learners}
          desc={`색이 진할수록 그날 학습한 사람이 많아요 · ${range}`}
          note={
            filtered
              ? '강의·난이도·기기 필터는 이 달력에 적용되지 않아요(전체 학습자 기준).'
              : undefined
          }
          unit="명"
          what="학습자 수"
          tip={(v) => `학습한 사람 ${num(v)}명`}
          dayLearners={derived?.byDay ?? null}
          docked={wide}
          onPickLearner={onPickLearner}
        />
        <TreemapCard
          rows={model.trackEvents}
          desc={`면적 = 강의별 이벤트 비중 · ${range}`}
          note={trackNote}
        />
        <ScatterCard
          span={12}
          desc={`학습자 한 명이 한 점 · 가로 = 선택 기간 이벤트 건수, 세로 = 평균 퀴즈 점수 · ${range}`}
          note="상관계수는 −1~1 사이 값이고 0에 가까우면 직선 관계가 거의 없다는 뜻이에요. 많이 학습한 사람이 점수가 높은지 낮은지를 보는 것이고, 원인을 뜻하지 않아요. 이벤트는 강의·난이도 필터와 상관없이 그 기간 전체 건수이고, 점수는 강의·난이도 필터를 따라요."
          points={derived?.scatter ?? null}
          loading={pending}
          xLabel="이벤트 건수"
          unit="학습자"
          counter="명"
          label="학습자별 이벤트 건수와 평균 퀴즈 점수"
          // 점이 작고 옅어 모두 같아 보여 키우고, 겹친 곳이 더 진해지게
          // 45%로 둔다(12/21 사용자 결정, 전에는 2.5px·35%)
          dot={5.5}
          opacity={0.45}
          hover={false}
        />
        <DonutCard
          done={model.donut.done}
          total={model.donut.total}
          desc={`관측 조합 중 완료 이벤트가 있는 비율 · ${range}`}
          unit=" 조합"
          note="관측 조합은 선택한 기간에 시작한 학습자·콘텐츠 한 쌍이에요. 강의·난이도·기기 필터가 적용되고, 전체 커리큘럼 진도율은 아니에요."
        />
        <StalledCard
          span={7}
          desc="완료 못 한 학습자·콘텐츠의 최고 진도(%) · 전체 기간"
          bins={model.stalled.bins}
          near={model.stalled.near}
        />
        <CompletionListsCard
          desc={`학습자 ID를 누르면 개인 화면으로, 리포트를 누르면 학부모용 리포트를 만들어요 · ${range}`}
          completed={derived?.completed ?? null}
          near={nearCompleteRows(ov, f, dm, cal)}
          tracks={ov.tracks}
          dayLabel={cal.dayLabel}
          onPickLearner={onPickLearner}
          onReport={onReport}
        />
        <ChartCard
          id="activity"
          span={7}
          title="학습 활동량 변화"
          desc={`이벤트 건수 · ${range}`}
          action={
            <Segmented
              label="집계 단위"
              value={unit}
              options={ACTIVITY_UNITS}
              onChange={setUnit}
            />
          }
        >
          {model.activity.values.some((v) => v > 0) ? (
            <>
              <ActivityChart
                unit={unit}
                values={model.activity.values}
                d0={model.activity.d0}
                cal={cal}
              />
              <Note
                text={`강의·난이도·기기 필터가 적용돼요.${model.activity.gapText} 주·월 보기의 *는 일부 날짜만 있는 구간이에요.`}
              />
            </>
          ) : (
            <EmptyNote>이 범위에는 학습 기록이 없어요.</EmptyNote>
          )}
        </ChartCard>
        <ChartCard
          id="rate"
          span={5}
          title="완료율"
          desc={`주차별로 처음 기록된 학습자·콘텐츠 조합 중 완료 이벤트가 있는 비율 · ${range}`}
        >
          {model.rate.pairs.some((v) => v > 0) ? (
            <>
              <RateChart
                pairs={model.rate.pairs}
                done={model.rate.done}
                from={model.rate.from}
                cal={cal}
              />
              <Note
                text={`조합이 처음 기록된 주에 센 뒤 나중에라도 완료됐는지를 봐요. 완료는 시작한 뒤에 쌓여서 나중 주일수록 낮아 보일 수 있고, *는 7일이 안 되는 주예요. 주마다 완료할 시간이 달라 서로 단순 비교하지 않아요. 강의·난이도·기기 필터가 적용돼요.`}
              />
            </>
          ) : (
            <EmptyNote>이 범위에는 학습 기록이 없어요.</EmptyNote>
          )}
        </ChartCard>
        <ChartCard
          id="scores"
          span={8}
          title="평가 점수 변화"
          desc="일별 퀴즈 평균 · 선택 기간 밖은 회색 · 로그가 없는 날은 선이 끊겨요"
        >
          {!derived ? (
            pending
          ) : derived.dayScores.length ? (
            <ScoreChart
              points={derived.dayScores}
              avg={model.allScore}
              from={f.from}
              to={f.to}
              cal={cal}
              label="일별 평균 퀴즈 점수"
              dot={3.5}
              brk
            />
          ) : (
            <EmptyNote>이 범위에는 퀴즈 기록이 없어요.</EmptyNote>
          )}
        </ChartCard>
        <TypeBarsCard
          rows={model.eventTypes}
          desc={`이벤트 종류별 건수 · ${range}`}
          note="강의·난이도·기기 필터가 적용돼요."
        />
        <DataQualityCard
          items={model.quality}
          tip={`선택 기간 문제 로그 ${num(model.bad)}건 · 중복 log_id와 필수 값 누락은 0건. 가입일보다 앞선 로그는 학습자 ${num(ov.insights.beforeJoinLearners)}명에게서 나왔어요. 등록 학습자 ${num(ov.meta.registeredLearners)}명 중 ${num(ov.insights.inactiveRegistered)}명(${pct(ov.insights.inactiveRegistered / ov.meta.registeredLearners, 0)})은 이 기간 로그가 없어요.`}
        />
      </ChartGrid>
    </>
  );
}
