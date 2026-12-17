'use client';
import { num } from '../utils/format';
import {
  periodName,
  reportDate,
  reportPeriodText,
  scoreText,
  type ParentReportData,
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
import { parentPoints } from '../utils/reportInsights';
import { PercentBars, ReportFigure, ScoreTrend } from './ReportCharts';

const FOOT_NOTE =
  '숫자는 문서를 만든 시점의 학습 로그 집계값이에요. 보호자 연락처와 동의 여부는 담지 않고, 보내기 직전에 LMS에서 동의를 다시 확인해요. 프리뷰의 학습 로그는 가짜 데이터예요.';

/**
 * 학부모용 학습 리포트 문서(수정 불가). 저장된 report_data(서버 공유 스키마)만으로 그린다.
 * 구성은 서버 문서 본문(설명 → 수강 강좌와 진도 → 퀴즈 점수)에 요약 칸을 더한 것이다.
 * 원본 로그 필드(로그 ID·기기·배치)와 보호자 정보는 담지 않는다.
 */
export function ParentReportDocument({ report }: { report: ParentReportData }) {
  const { period, learner, quizzes, narrative } = report.data;
  const periodLine = `${periodName(period.kind)} · 학습 기간 ${reportPeriodText(period)} (한국 시간) · 생성 ${reportDate(report.data.generated_at)}`;
  const points = parentPoints(report);
  const scored = quizzes.filter((q) => q.score !== null);
  const finished = learner.progress.filter((t) => t.completed).length;
  return (
    <div
      className="@container/report grid gap-8 break-keep"
      data-learning-report="parent"
    >
      <ReportCover
        label="서비스팀 · 학부모용 학습 리포트"
        title={`${learner.name} 학습 리포트`}
        meta={<p className="m-0">{periodLine}</p>}
      />

      <p className="m-0 rounded-xl bg-[#f7f7f9] p-4 text-sm leading-relaxed">
        {narrative}
      </p>

      <ReportBlock title="1. 요약">
        <ReportCells>
          <ReportCell label="영상 시청" first>
            {num(learner.video_views)}
            <Unit>개</Unit>
          </ReportCell>
          <ReportCell label="퀴즈 응시">
            {num(learner.quiz_attempts)}
            <Unit>회</Unit>
            <Sub>재응시 포함</Sub>
          </ReportCell>
          <ReportCell label="평균 점수">
            {learner.average_score === null ? '–' : learner.average_score}
            {learner.average_score !== null && <Unit>점</Unit>}
          </ReportCell>
          <ReportCell label="수강 강좌">
            {num(learner.progress.length)}
            <Unit>개</Unit>
            <Sub>완강 {num(finished)}개</Sub>
          </ReportCell>
        </ReportCells>
      </ReportBlock>

      <ReportBlock title="2. 잘한 점과 보강할 점">
        <div className="grid gap-3 @min-[640px]/report:grid-cols-2">
          <PointList
            title="잘한 점"
            items={points.strengths}
            className="bg-[#e6f2ee]"
            empty="이 기간 기록이 적어요."
          />
          <PointList
            title="보강할 점"
            items={points.needs}
            className="bg-[#fbeee3]"
            empty="눈에 띄게 보강할 점이 없어요."
          />
        </div>
      </ReportBlock>

      <ReportBlock title="3. 강좌별 진도">
        {learner.progress.length ? (
          <ReportFigure title="진도" meta="완강 = 90% 이상">
            <PercentBars
              name="강좌별 진도"
              rows={learner.progress.map((t) => ({
                label: t.title,
                value: t.progress,
              }))}
            />
          </ReportFigure>
        ) : (
          <Empty text="이 기간에 학습한 강좌가 없어요." />
        )}
      </ReportBlock>

      <ReportBlock title="4. 퀴즈 점수">
        {quizzes.length ? (
          <div className="grid gap-4">
            {scored.length > 1 && (
              <ReportFigure
                title="점수 추이"
                meta={`응시 순서 · 점선 = 평균 ${learner.average_score ?? '–'}점`}
              >
                <ScoreTrend
                  avg={learner.average_score}
                  rows={scored.map((q, i) => ({
                    label: `${i + 1}회`,
                    value: q.score ?? 0,
                  }))}
                />
              </ReportFigure>
            )}
            <ReportTable
              caption="퀴즈 점수"
              head={['강좌', '퀴즈', '응시일', '점수']}
              numeric={[3]}
              rows={quizzes.map((q) => [
                q.track_title,
                q.title,
                reportDate(q.submitted_at),
                scoreText(q.score),
              ])}
            />
          </div>
        ) : (
          <Empty text="이 기간에 응시한 퀴즈가 없어요." />
        )}
      </ReportBlock>

      <ReportBlock title="5. 다음 단계 · 가정에서 도울 일">
        <PointList
          title=""
          items={points.next}
          className="bg-[#f7f7f9]"
          empty=""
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

function Empty({ text }: { text: string }) {
  return (
    <p className="m-0 rounded-xl bg-[#f7f7f9] p-4 text-sm text-muted-foreground">
      {text}
    </p>
  );
}

function PointList({
  title,
  items,
  className,
  empty,
}: {
  title: string;
  items: string[];
  className: string;
  empty: string;
}) {
  return (
    <div className={`rounded-xl p-4 ${className}`}>
      {title && <p className="m-0 mb-2 text-sm font-semibold">{title}</p>}
      {items.length ? (
        <ul className="m-0 grid gap-1 pl-4 text-sm">
          {items.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}
