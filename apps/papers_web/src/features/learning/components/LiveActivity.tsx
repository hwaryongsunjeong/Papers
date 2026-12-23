import type { LearningSample } from '../utils/sample';
import { useState } from 'react';
import type { LiveActivityData } from '../utils/live-activity';
import { ACTIVITY_UNITS, type ActivityUnit } from '../utils/charts';
import { ChartCard, ChartGrid, EmptyNote, Segmented, Note } from './ChartCard';
import { ProgressCalendarCard } from './ProgressCalendar';
import { DonutCard, TreemapCard } from './PartCharts';
import { ScatterCard } from './ShapeCharts';
import { StalledCard } from './ColumnCharts';
import { CompletionListsCard, DataQualityCard } from './CompletionLists';
import { ActivityChart } from './ActivityChart';
import { RateChart } from './RateChart';
import { ScoreChart } from './LineCharts';
import { TypeBarsCard } from './BarCharts';

function Concept({
  item,
  answer,
}: {
  item: LearningSample['criteria']['average'];
  answer: string;
}) {
  return (
    <details className="text-[13px] leading-5 text-muted-foreground">
      <summary className="cursor-pointer font-medium text-primary">
        {item.question}
      </summary>
      <p className="mt-2 mb-1 text-foreground">{answer}</p>
      <small>
        개념 참고 · {item.id} · {item.concepts.join(' · ')}
      </small>
    </details>
  );
}
export function LiveActivity({
  sample,
  summary: s,
  titles,
  names,
  onPick,
  onReport,
}: {
  sample?: LearningSample;
  summary: LiveActivityData;
  titles: Map<string, string>;
  names: Map<string, string>;
  onPick: (id: string) => void;
  onReport?: (id: string) => void;
}) {
  const [unit, setUnit] = useState<ActivityUnit>('day');
  const labels = s.trackIds.map((id) => titles.get(id) ?? id);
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
    <ChartGrid>
      <ProgressCalendarCard
        values={s.active}
        d0={0}
        cal={s.cal}
        activeDays={s.active}
        desc="색이 진할수록 그날 학습한 사람이 많아요."
        unit="명"
        what="활동 학습자 수"
        tip={(v) => `학습한 사람 ${v}명`}
        dayLearners={s.byDay}
        onPickLearner={onPick}
      />
      <TreemapCard
        minHeight={s.cal.days <= 14 ? 220 : undefined}
        rows={s.tracks.map((t, i) => ({ label: labels[i], value: t.value }))}
        desc="선택 기간의 강의별 학습 이벤트 비중"
        note={sample ? '' : '강의명이 없는 경우 강좌 ID를 표시해요.'}
      />
      {points.length > 0 && (
        <ScatterCard
          span={12}
          points={points}
          desc="학습자 한 명이 한 점 · 가로는 이벤트 건수, 세로는 평균 퀴즈 점수"
          note="채점된 퀴즈가 있는 학습자만 표시해요. 상관관계가 원인을 의미하지는 않아요."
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
            desc="선택 기간에 기록된 학습자·콘텐츠 조합 기준"
            unit=" 조합"
            note={
              sample
                ? `학습 완료 기록이 있는 조합 ${s.done.toLocaleString('ko-KR')}건을 전체 ${s.total.toLocaleString('ko-KR')}건으로 나눈 비율이에요. 퀴즈 제출만으로는 완료로 세지 않아요.`
                : '진도 90% 이상의 영상 완료 또는 퀴즈 제출을 완료로 세요. 강좌 전체 완강률과는 달라요.'
            }
          />
          <StalledCard
            span={7}
            bins={s.bins}
            near={s.near.length}
            desc="완료 기록이 없는 학습자·콘텐츠별 최고 진도(%)"
          />
          <CompletionListsCard
            desc={
              onReport
                ? '학습자 ID로 개인 기록을 열거나 리포트로 학부모 보고서를 미리 볼 수 있어요.'
                : '학습자 ID를 눌러 개인 기록을 확인하세요.'
            }
            completed={s.completed}
            near={s.near}
            tracks={labels}
            dayLabel={s.cal.dayLabel}
            onPickLearner={onPick}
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
        <ActivityChart unit={unit} values={s.eventsByDay} d0={0} cal={s.cal} />
        <Note text="주별·월별 보기에서 별표는 기간 일부만 포함된 구간이에요." />
      </ChartCard>
      {s.total > 0 && (
        <ChartCard
          id="rate"
          span={5}
          title="완료율"
          desc="처음 기록된 주차별 학습자·콘텐츠 조합의 완료율"
        >
          <RateChart pairs={s.starts} done={s.finishes} from={0} cal={s.cal} />
          <Note text="선택 기간 안에서 첫 기록이 있는 주를 기준으로, 종료일까지 완료한 비율을 계산해요." />
          {sample && (
            <Concept
              item={sample.criteria.ratio}
              answer={`비는 두 수를 나란히 비교하고, 비율은 비교하는 양을 기준량으로 나눈 값이에요. 선택 기간의 완료 건수와 전체 조합의 비는 ${s.done} 대 ${s.total}이고, 완료율은 ${s.done} ÷ ${s.total} × 100 ≈ ${((100 * s.done) / s.total).toFixed(1)}%예요.`}
            />
          )}
        </ChartCard>
      )}
      <ChartCard
        id="scores"
        span={8}
        title="평가 점수 변화"
        desc="일별 퀴즈 평균 · 채점 기록이 없는 날은 선이 끊겨요."
      >
        {s.average === null ? (
          <EmptyNote>선택 기간에 채점된 퀴즈가 없어요.</EmptyNote>
        ) : (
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
        )}
        {sample && s.scored > 0 && (
          <Concept
            item={sample.criteria.average}
            answer={`평균은 값의 합을 개수로 나눈 값이에요. 퀴즈 제출 ${s.scored.toLocaleString('ko-KR')}건의 점수를 모두 더한 뒤 제출 수로 나누면 평균 ${s.average?.toFixed(1)}점이에요. 여러 번 제출한 점수도 포함해요.`}
          />
        )}
      </ChartCard>
      <TypeBarsCard
        rows={s.events}
        desc="이벤트 종류별 건수"
        note="같은 학습자의 반복 행동도 각각 한 건으로 계산해요."
      />
      <DataQualityCard
        items={sample?.quality ?? s.quality}
        tip={
          sample
            ? `원본 ${sample.total.toLocaleString('ko-KR')}건 전체 기준이에요. 오류가 겹친 행은 한 번만 제외했어요.`
            : '선택한 로그 전체에서 각 항목이 차지하는 비율이에요. 기기 미분류는 Other로 수신된 기록이에요.'
        }
      />
    </ChartGrid>
  );
}
