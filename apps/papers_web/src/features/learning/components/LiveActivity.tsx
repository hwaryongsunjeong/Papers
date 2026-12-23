import { ActivityHeatmap } from './ActivityHeatmap';
import { displayTitle } from '../utils/learner-display';
import { LearnerNames } from './LearnerLink';
import { useState } from 'react';
import type { LiveActivityData } from '../utils/live-activity';
import { ACTIVITY_UNITS, type ActivityUnit } from '../utils/charts';
import { ChartCard, ChartGrid, Segmented } from './ChartCard';
import { ProgressCalendarCard } from './ProgressCalendar';
import { DonutCard } from './PartCharts';
import { ScatterCard } from './ShapeCharts';
import { StalledCard } from './ColumnCharts';
import { CompletionListsCard, DataQualityCard } from './CompletionLists';
import { ActivityChart } from './ActivityChart';
import { RateChart } from './RateChart';
import { ScoreChart } from './LineCharts';
import { TypeBarsCard } from './BarCharts';

export function LiveActivity({
  summary: s,
  titles,
  names,
  onPick,
  canReport,
  onReport,
}: {
  summary: LiveActivityData;
  titles: Map<string, string>;
  names: Map<string, string>;
  onPick: (id: string) => void;
  canReport?: (id: string) => boolean;
  onReport?: (id: string) => void;
}) {
  const [unit, setUnit] = useState<ActivityUnit>(
    s.cal.days > 90 ? 'month' : 'day',
  );
  const labels = s.trackIds.map((id) => titles.get(id) ?? displayTitle(id));
  const points = s.learners.flatMap((u) =>
    u.average_score === null
      ? []
      : [
          {
            x: u.events,
            y: u.average_score,
            tip: names.get(u.user_id) ?? u.user_id,
          },
        ],
  );
  return (
    <LearnerNames.Provider value={names}>
      <ChartGrid>
        <ProgressCalendarCard
          values={s.active}
          d0={0}
          cal={s.cal}
          activeDays={s.active}
          desc="일별 활동 학생 수"
          unit="명"
          what="활동 학습자 수"
          tip={(v) => `학습한 사람 ${v}명`}
          dayLearners={s.byDay}
          onPickLearner={onPick}
        />
        {s.totals.logs > 0 && (
          <>
            <ActivityHeatmap summary={s} labels={labels} />
            {points.length > 0 && (
              <ScatterCard
                span={12}
                points={points}
                desc="학생별 학습 활동 건수와 평균 퀴즈 점수"
                note="퀴즈 채점 이력이 있는 학생 기준"
                xLabel="이벤트 건수"
                unit="학습자"
                counter="명"
                label="학습자별 이벤트 건수와 평균 퀴즈 점수"
                dot={points.length > 500 ? 3 : 5}
                opacity={points.length > 500 ? 0.54 : 0.76}
              />
            )}
            {s.total > 0 && (
              <>
                <DonutCard
                  done={s.done}
                  total={s.total}
                  desc="학생별 학습 콘텐츠 기준"
                  unit=" 조합"
                  note="같은 학생의 반복 학습은 콘텐츠별로 한 번만 집계합니다."
                />
                <StalledCard
                  span={7}
                  bins={s.bins}
                  near={s.near.length}
                  desc="완료 기록이 없는 학습자·콘텐츠별 최고 진도(%)"
                />
                <CompletionListsCard
                  desc=""
                  completed={s.completed}
                  near={s.near}
                  tracks={labels}
                  dayLabel={s.cal.dayLabel}
                  onPickLearner={onPick}
                  canReport={canReport}
                  onReport={onReport}
                  live
                />
              </>
            )}
            <ChartCard
              id="activity"
              span={s.total ? 7 : 12}
              title="학습 활동량 변화"
              desc="선택 기간의 학습 이벤트 건수"
              action={
                <Segmented
                  label="집계 단위"
                  value={unit}
                  options={ACTIVITY_UNITS}
                  onChange={setUnit}
                />
              }
            >
              <ActivityChart
                unit={unit}
                values={s.eventsByDay}
                d0={0}
                cal={s.cal}
              />
            </ChartCard>
            {s.total > 0 && (
              <ChartCard
                id="rate"
                span={5}
                title="완료율"
                desc="학습 시작 주차별 콘텐츠 완료율"
              >
                <RateChart
                  pairs={s.starts}
                  done={s.finishes}
                  from={0}
                  cal={s.cal}
                />
              </ChartCard>
            )}
            {s.average !== null && (
              <ChartCard
                id="scores"
                span={8}
                title="평가 점수 변화"
                desc="일별 평균 퀴즈 점수"
              >
                <ScoreChart
                  points={s.scores}
                  avg={s.average}
                  from={0}
                  to={s.cal.lastWeek}
                  cal={s.cal}
                  label="일별 퀴즈 평균"
                  dot={3.5}
                  brk
                />
              </ChartCard>
            )}
            <TypeBarsCard
              full={s.average === null}
              rows={s.events}
              desc="이벤트 종류별 건수"
              note="반복 활동 포함"
            />
            <DataQualityCard
              items={s.quality}
              tip="선택 기간의 전체 학습 활동 대비 비율입니다."
            />
          </>
        )}
      </ChartGrid>
    </LearnerNames.Provider>
  );
}
