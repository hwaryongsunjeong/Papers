'use client';
// 학습자 한 명 보기: 머리줄(ID·활동 등급·선호 기기·기간) → KPI → 12열 차트 그리드. 모든 차트가 이 학습자 기록만 쓴다.
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui';
import type {
  LearnerDetails,
  LearnerSummary,
  LearningOverview,
} from '../schemas/learning';
import { ACTIVITY_UNITS, type ActivityUnit } from '../utils/charts';
import type { LearningFilter } from '../utils/filters';
import {
  ACTIVITY_NAMES,
  DEVICES,
  LEVEL_KEYS,
  learnerNo,
  type LearningCalendar,
} from '../utils/format';
import { learnerModel } from '../utils/learner';
import { dimensionOf } from '../utils/overview';
import { ActivityChart } from './ActivityChart';
import { FunnelCard, TypeBarsCard } from './BarCharts';
import {
  ChartCard,
  ChartGrid,
  EmptyNote,
  Note,
  Segmented,
  cardBox,
} from './ChartCard';
import { ScoreDistCard, StalledCard } from './ColumnCharts';
import { ContentTableCard } from './ContentTable';
import { InsightStrip, KpiRow } from './KpiCards';
import { Avatar } from './LearnerCombobox';
import { ScoreChart } from './LineCharts';
import { ProgressCalendarCard } from './ProgressCalendar';
import { ScoreHeatCard, TrackProgressCard } from './ProgressCards';
import { DonutCard, TreemapCard } from './PartCharts';
import { RadarCard, ScatterCard } from './ShapeCharts';

const NO_FILTER = '트랙·난이도 필터는 이 차트에 적용되지 않아요.';

export function LearnerView({
  overview: ov,
  details,
  learner: a,
  filter: f,
  cal,
  onFilter,
}: {
  overview: LearningOverview;
  details: LearnerDetails;
  learner: LearnerSummary;
  filter: LearningFilter;
  cal: LearningCalendar;
  onFilter: (change: Partial<LearningFilter>) => void;
}) {
  const [unit, setUnit] = useState<ActivityUnit>('day');
  const m = useMemo(
    () => learnerModel(ov, details, a, f, dimensionOf(ov, f), cal),
    [ov, details, a, f, cal],
  );
  const range = cal.rangeText(f.from, f.to);
  const pickCell = (track: string, level: (typeof LEVEL_KEYS)[number]) =>
    onFilter(
      f.track === track && f.level === level
        ? { track: null, level: null }
        : { track, level },
    );
  return (
    <>
      <section
        aria-label={`${a.id} 요약`}
        className={`${cardBox} flex flex-col gap-3.5 px-5 py-[18px]`}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Avatar text={learnerNo(a.id)} large />
          <h2 className="font-bold tracking-[-0.02em]">{a.id}</h2>
          <div className="flex flex-wrap gap-1.5">
            <Badge
              variant={a.activity === 2 ? 'outline' : 'secondary'}
              className={
                a.activity === 2 ? 'border-0 bg-accent text-primary' : ''
              }
            >
              활동 등급 {ACTIVITY_NAMES[a.activity] ?? '–'}
            </Badge>
            <Badge variant="secondary">
              선호 기기 {DEVICES[a.device] ?? '–'}
            </Badge>
            <Badge variant="secondary">
              {cal.dayLabel(a.firstDay)} ~ {cal.dayLabel(a.lastDay)}
            </Badge>
          </div>
        </div>
        <div className="border-t border-border pt-3.5">
          <InsightStrip
            insights={m.insights}
            label="이 학습자의 발견 (전체 기간)"
          />
        </div>
      </section>
      <KpiRow kpis={m.kpis} />
      <ChartGrid>
        <ProgressCalendarCard
          values={m.calendar.values}
          d0={m.calendar.d0}
          cal={cal}
          activeDays={ov.daily.learners}
          desc={`색이 진할수록 그날 많이 학습했어요 · ${range}`}
          note={
            f.track || f.level
              ? '트랙·난이도 필터는 이 달력에 적용되지 않아요.'
              : undefined
          }
          unit="건"
          what="이벤트 건수"
          tip={m.calendar.tip}
        />
        <TreemapCard
          rows={m.trackEvents}
          desc={`면적 = 트랙별 이벤트 비중 · ${range}`}
          note={NO_FILTER}
        />
        <RadarCard
          rows={m.radar}
          desc={`트랙별 평균 퀴즈 점수 · ${range}`}
          note={NO_FILTER}
        />
        <ScatterCard
          span={7}
          desc={`콘텐츠 한 개가 한 점 · 가로 = 그 콘텐츠의 이벤트 건수, 세로 = 평균 퀴즈 점수 · ${range}`}
          note="상관계수는 −1~1 사이 값이고 0에 가까우면 직선 관계가 거의 없다는 뜻이에요. 퀴즈를 제출한 콘텐츠만 점으로 그려요. 점이 몇 개 안 되면 상관계수는 참고용이에요. 트랙·난이도 필터는 적용되지 않아요."
          points={m.scatter}
          xLabel="콘텐츠별 이벤트 건수"
          unit="콘텐츠"
          label={`${a.id} 콘텐츠별 이벤트 건수와 평균 퀴즈 점수`}
          dot={5}
          opacity={0.7}
        />
        <DonutCard
          done={m.donut.done}
          total={m.donut.total}
          desc={`관측 콘텐츠 중 완료 이벤트가 있는 비율 · ${range}`}
          unit=" 개"
          note="관측 콘텐츠는 선택한 기간에 이 학습자가 학습한 콘텐츠예요. 트랙·난이도 필터가 적용돼요."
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
          {m.activity.values.some((v) => v > 0) ? (
            <>
              <ActivityChart
                unit={unit}
                values={m.activity.values}
                d0={m.activity.d0}
                cal={cal}
              />
              <Note
                text={`${NO_FILTER} 주·월 보기의 *는 일부 날짜만 있는 구간이에요.`}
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
          desc="하루 평균 퀴즈 점수 · 선택 기간 밖은 회색"
        >
          {m.dayScores.length ? (
            <ScoreChart
              points={m.dayScores}
              avg={m.allAvg}
              from={f.from}
              to={f.to}
              cal={cal}
              label={`${a.id} 하루 평균 퀴즈 점수`}
            />
          ) : (
            <EmptyNote>제출한 퀴즈가 없어요.</EmptyNote>
          )}
        </ChartCard>
        <TypeBarsCard
          rows={m.eventTypes}
          desc={`이벤트 종류별 건수 · ${range}`}
          note={NO_FILTER}
        />
        <TrackProgressCard
          rows={m.progress}
          desc={`강의별 평균 최고 진도 · 난이도별 완료/시작 콘텐츠 수 · ${range}`}
          onPick={pickCell}
        />
        <ScoreHeatCard
          tracks={ov.tracks}
          grid={m.heat}
          desc={`평균 퀴즈 점수 · ${range}`}
          note={NO_FILTER}
        />
        <StalledCard
          span={5}
          desc="미완료 콘텐츠의 최고 진도(%)"
          bins={m.stalled.bins}
          everyValue
        />
        <FunnelCard funnel={m.funnel} />
        <ChartCard
          id="trend"
          span={8}
          title="퀴즈 점수 추이"
          desc="제출한 날짜별 점수 · 선택 기간 밖은 회색"
        >
          {m.trend.length ? (
            <ScoreChart
              points={m.trend}
              avg={m.allAvg}
              from={f.from}
              to={f.to}
              cal={cal}
              label={`${a.id} 퀴즈 점수 추이`}
            />
          ) : (
            <EmptyNote>이 범위에 제출한 퀴즈가 없어요.</EmptyNote>
          )}
        </ChartCard>
        <ScoreDistCard bins={m.dist.bins} count={m.dist.count} />
        <ContentTableCard rows={m.contents} dayLabel={cal.dayLabel} />
      </ChartGrid>
    </>
  );
}
