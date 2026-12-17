'use client';
import { Fragment } from 'react';
import { num } from '../utils/format';
import {
  periodName,
  reportDate,
  reportDateTime,
  reportPeriodText,
  scoreText,
  type SummaryReportData,
} from '../utils/reports';
import {
  ReportBlock,
  ReportCell,
  ReportCells,
  ReportCover,
  ReportTable,
  Sub,
  Unit,
} from './ReportParts';
import {
  eventBins,
  scoreBins,
  summaryInsights,
  trackShareLines,
} from '../utils/reportInsights';
import {
  InsightCards,
  BinColumns,
  PercentBars,
  ReportFigure,
} from './ReportCharts';
import { ShareTreemap } from './PartCharts';

const COHORT_NOTE =
  '이 기간에 강좌를 처음 시작한 학습자만 셌어요. 그래서 수강자 수는 활동 학습자 수와 기준이 달라요. 완강은 영상·퀴즈의 90% 이상을 마친 경우예요.';
const NO_INSIGHT =
  '규칙에 걸린 항목이 없어요. 진도와 점수가 기준(진도 50%, 점수 70점) 안에 있어요.';
// 두 문장을 줄로 나눠 보여 준다(완강 기준 설명은 다음 줄)
const NO_COMPLETED = [
  '이 기간에 강좌를 끝까지 마친 학습자가 아직 없어요.',
  '완강은 영상·퀴즈의 90% 이상이에요.',
];
// DEFAULT: report_data v1에는 강좌별 이벤트 수가 없어 수강자 수 비중을 그린다.
// v2(설계안 2026-12-17)에 tracks[].events가 들어오면 '강의별 활동 비중'으로 바꾼다.
const SHARE_NOTE =
  '한 학습자가 여러 강좌를 시작하면 강좌마다 셌어요. 상자 면적은 차이가 잘 보이도록 비중을 제곱해 그렸어요. 정확한 값은 아래 목록을 보세요.';
const FOOT_NOTE =
  '숫자는 문서를 만든 시점의 학습 로그 집계값이고, 나중에 다시 집계해도 바뀌지 않아요. 보호자 연락처와 동의 여부는 담지 않아요. 프리뷰의 학습 로그는 가짜 데이터예요.';

/**
 * 학습 로그 통합본 문서(수정 불가). 저장된 report_data(서버 공유 스키마)만으로 그린다.
 * 구성: 요약 → 핵심 발견 → 강좌별 진도·완강률 → 강좌별 수강자 비중 → 학습자 분포 → 학습자별 상세.
 * 차트는 학습 로그 대시보드와 같은 부품(Recharts)을 쓴다.
 * 만들기 대화상자의 미리보기와 문서 화면이 같은 컴포넌트를 쓴다.
 */
export function SummaryReportDocument({
  report,
}: {
  report: SummaryReportData;
}) {
  const { period, totals, learners, tracks } = report.data;
  const periodLine = `${periodName(period.kind)} · 학습 기간 ${reportPeriodText(period)} (한국 시간)`;
  const insights = summaryInsights(report);
  const scores = learners.flatMap((l) =>
    l.average_score === null ? [] : [l.average_score],
  );
  const anyCompleted = tracks.some((t) => t.completed > 0);
  const shareRows = tracks.map((t) => ({ label: t.title, value: t.learners }));
  const shares = trackShareLines(tracks);
  const madeLine = `집계 갱신 ${reportDateTime(report.data.refreshed_at)} · 생성 ${reportDate(report.data.generated_at)}`;
  return (
    <div
      className="@container/report grid gap-8 break-keep"
      data-learning-report="summary"
    >
      <ReportCover
        label="서비스팀 · 학습 로그 통합본"
        title="학습 로그 통합본"
        meta={
          <>
            <p className="m-0">{periodLine}</p>
            <p className="m-0">{madeLine}</p>
          </>
        }
      />

      <ReportBlock title="1. 요약">
        <ReportCells>
          <ReportCell label="학습 로그" first>
            {num(totals.logs)}
            <Unit>건</Unit>
          </ReportCell>
          <ReportCell label="활동 학습자">
            {num(totals.learners)}
            <Unit>명</Unit>
          </ReportCell>
          <ReportCell label="영상 시청">
            {num(totals.video_views)}
            <Unit>건</Unit>
            <Sub>학습자·영상 한 쌍을 1건으로</Sub>
          </ReportCell>
          <ReportCell label="퀴즈 응시">
            {num(totals.quiz_attempts)}
            <Unit>회</Unit>
            <Sub>재응시 포함</Sub>
          </ReportCell>
        </ReportCells>
      </ReportBlock>

      <ReportBlock title="2. 핵심 발견">
        <InsightCards items={insights} empty={NO_INSIGHT} />
      </ReportBlock>

      <ReportBlock title="3. 강좌별 진도·완강률">
        {tracks.length ? (
          <div className="grid gap-4 @min-[640px]/report:grid-cols-2">
            <ReportFigure title="평균 진도" meta="강좌별">
              <PercentBars
                name="강좌별 평균 진도"
                rows={tracks.map((t) => ({
                  label: t.title,
                  value: t.average_progress,
                }))}
              />
            </ReportFigure>
            <ReportFigure title="완강률" meta="완강자 ÷ 수강자">
              {anyCompleted ? (
                <PercentBars
                  name="강좌별 완강률"
                  rows={tracks.map((t) => ({
                    label: t.title,
                    value: t.learners ? (t.completed / t.learners) * 100 : 0,
                  }))}
                />
              ) : (
                <p className="m-0 grid text-sm text-muted-foreground">
                  {NO_COMPLETED.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </p>
              )}
            </ReportFigure>
          </div>
        ) : (
          <p className="m-0 rounded-xl bg-[#f7f7f9] p-4 text-sm text-muted-foreground">
            이 기간에 강좌를 처음 시작한 학습자가 없어요.
          </p>
        )}
        <p className="m-0 mt-2 text-xs text-muted-foreground">{COHORT_NOTE}</p>
      </ReportBlock>

      {tracks.length > 0 && (
        <ReportBlock title="4. 강좌별 수강자 비중">
          <ReportFigure title="수강자 비중" meta="면적 = 강좌별 수강자 수 비중">
            <ShareTreemap
              rows={shareRows}
              name="강좌별 수강자 비중"
              countLabel="수강자"
              unit="명"
              height={300}
              minHeight={300}
              soft
            />
            <ul className="m-0 mt-3 grid gap-x-6 gap-y-1 pl-4 text-[13px] @min-[640px]/report:grid-cols-2">
              {shares.map((line) => (
                <li key={line.key}>
                  {line.parts.map((part, i) => {
                    const last = i === line.parts.length - 1;
                    // 조각 안에서는 줄을 바꾸지 않고, 점은 앞 조각 끝에 붙인다
                    return (
                      <Fragment key={part}>
                        <span className="whitespace-nowrap">
                          {last ? part : `${part} ·`}
                        </span>
                        {!last && ' '}
                      </Fragment>
                    );
                  })}
                </li>
              ))}
            </ul>
          </ReportFigure>
          <p className="m-0 mt-2 text-xs text-muted-foreground">{SHARE_NOTE}</p>
        </ReportBlock>
      )}

      <ReportBlock title="5. 학습자 분포">
        <div className="grid gap-4 @min-[640px]/report:grid-cols-2">
          <ReportFigure
            title="학습량"
            meta="이벤트 수 구간(시작값)별 학습자 수"
          >
            <BinColumns
              name="이벤트 수 구간별 학습자 수"
              bins={eventBins(learners.map((l) => l.events))}
            />
          </ReportFigure>
          <ReportFigure
            title="퀴즈 평균 점수"
            meta="점수 구간(시작값)별 학습자 수 · 진한 막대 = 70점 미만"
          >
            {scores.length ? (
              <BinColumns
                name="점수 구간별 학습자 수"
                bins={scoreBins(scores)}
              />
            ) : (
              <p className="m-0 text-sm text-muted-foreground">
                응시한 퀴즈가 없어요.
              </p>
            )}
          </ReportFigure>
        </div>
      </ReportBlock>

      <ReportBlock title="6. 학습자별 상세">
        <ReportTable
          caption="학습자별 상세"
          head={[
            '이름',
            '이벤트 수',
            '영상 시청 수',
            '퀴즈 응시 수',
            '평균 점수',
          ]}
          numeric={[1, 2, 3, 4]}
          rows={learners.map((l) => [
            l.name,
            `${num(l.events)}건`,
            `${num(l.video_views)}건`,
            `${num(l.quiz_attempts)}회`,
            scoreText(l.average_score),
          ])}
        />
      </ReportBlock>

      <p
        className="m-0 pt-3 text-[11px] text-muted-foreground"
        style={{ border: 0, borderTop: '1px dashed #d9cfc2' }}
      >
        {FOOT_NOTE}
      </p>
    </div>
  );
}
