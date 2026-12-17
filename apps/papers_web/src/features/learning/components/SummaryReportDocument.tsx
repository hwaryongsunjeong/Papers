'use client';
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
  ProgressBar,
  ReportBlock,
  ReportCell,
  ReportCells,
  ReportCover,
  ReportTable,
  Sub,
  Unit,
} from './ReportParts';

const COHORT_NOTE =
  '이 기간에 강좌를 처음 시작한 학습자만 셌어요. 그래서 수강자 수는 활동 학습자 수와 기준이 달라요. 완강은 영상·퀴즈의 90% 이상을 마친 경우예요.';
const FOOT_NOTE =
  '숫자는 문서를 만든 시점의 학습 로그 집계값이고, 나중에 다시 집계해도 바뀌지 않아요. 보호자 연락처와 동의 여부는 담지 않아요. 프리뷰의 학습 로그는 가짜 데이터예요.';

/**
 * 학습 로그 통합본 문서(수정 불가). 저장된 report_data(서버 공유 스키마)만으로 그린다.
 * 구성은 서버 문서 본문(학습자별 학습 현황 → 강좌별 진도)에 요약 칸을 더한 것이다.
 * 만들기 대화상자의 미리보기와 문서 화면이 같은 컴포넌트를 쓴다.
 */
export function SummaryReportDocument({
  report,
}: {
  report: SummaryReportData;
}) {
  const { period, totals, learners, tracks } = report.data;
  const periodLine = `${periodName(period.kind)} · 학습 기간 ${reportPeriodText(period)} (한국 시간)`;
  const madeLine = `집계 갱신 ${reportDateTime(report.data.refreshed_at)} · 생성 ${reportDate(report.data.generated_at)}`;
  return (
    <div
      className="@container/report grid gap-8"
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

      <ReportBlock title="2. 학습자별 학습 현황">
        <ReportTable
          caption="학습자별 학습 현황"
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

      <ReportBlock title="3. 강좌별 진도">
        {tracks.length ? (
          <ReportTable
            caption="강좌별 진도"
            head={['강좌', '수강자 수', '완강자 수', '평균 진도']}
            numeric={[1, 2, 3]}
            rows={tracks.map((t) => [
              t.title,
              `${num(t.learners)}명`,
              `${num(t.completed)}명`,
              <span key="p" className="inline-flex items-center gap-2">
                <ProgressBar
                  value={t.average_progress}
                  label={`${t.title} 평균 진도`}
                />
                {t.average_progress}%
              </span>,
            ])}
          />
        ) : (
          <p className="m-0 rounded-xl bg-[#f7f7f9] p-4 text-sm text-muted-foreground">
            이 기간에 강좌를 처음 시작한 학습자가 없어요.
          </p>
        )}
        <p className="m-0 mt-2 text-xs text-muted-foreground">{COHORT_NOTE}</p>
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
