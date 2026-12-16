'use client';
import { num } from '../utils/format';
import type { SummaryReport } from '../utils/reports';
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

const dot = (iso: string) => iso.slice(0, 10).replaceAll('-', '.');
const score = (v: number | null) => (v == null ? '–' : v.toFixed(1));

/**
 * 학습 로그 통합본 문서(수정 불가). 저장된 스냅샷만으로 그린다.
 * 만들기 대화상자의 미리보기와 문서 화면이 같은 컴포넌트를 쓴다.
 */
export function SummaryReportDocument({ report }: { report: SummaryReport }) {
  const { totals } = report;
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
            <p className="m-0">범위 {report.scope}</p>
            <p className="m-0">
              집계 {dot(report.range.from)} ~ {dot(report.range.to)} · 생성{' '}
              {dot(report.generatedAt)}
            </p>
          </>
        }
      />

      <ReportBlock title="1. 요약">
        <ReportCells>
          <ReportCell label="학습자" first>
            {num(totals.learners)}
            <Unit>명</Unit>
          </ReportCell>
          <ReportCell label="학습 기록">
            {num(totals.events)}
            <Unit>건</Unit>
          </ReportCell>
          <ReportCell label="영상 시작">
            {num(totals.videos)}
            <Unit>회</Unit>
            <Sub>퀴즈 제출 {num(totals.quizzes)}회</Sub>
          </ReportCell>
          <ReportCell label="퀴즈 평균">
            {score(totals.avgScore)}
            {totals.avgScore != null && <Unit>점</Unit>}
          </ReportCell>
        </ReportCells>
      </ReportBlock>

      <ReportBlock title="2. 강의별 진도">
        {report.tracks.length ? (
          <ReportTable
            caption="강의별 진도"
            head={['강의', '학습자', '시작', '완료', '평균 진도']}
            numeric={[1, 2, 3, 4]}
            rows={report.tracks.map((t) => [
              t.track,
              `${num(t.learners)}명`,
              `${num(t.started)}건`,
              `${num(t.completed)}건`,
              <span key="p" className="inline-flex items-center gap-2">
                <ProgressBar value={t.avgProgress} label={t.track} />
                {t.avgProgress}%
              </span>,
            ])}
          />
        ) : (
          <Empty />
        )}
        <p className="m-0 mt-2 text-xs text-muted-foreground">
          시작·완료는 학습자와 콘텐츠 한 쌍을 1건으로 셌어요.
        </p>
      </ReportBlock>

      <ReportBlock title="3. 학습자별 기록">
        {report.learners.length ? (
          <ReportTable
            caption="학습자별 기록"
            head={[
              '학습자',
              '학습 기록',
              '영상 시작',
              '퀴즈 제출',
              '퀴즈 평균',
            ]}
            numeric={[1, 2, 3, 4]}
            rows={report.learners.map((l) => [
              l.id,
              `${num(l.events)}건`,
              `${num(l.videos)}회`,
              `${num(l.quizzes)}회`,
              score(l.avgScore),
            ])}
          />
        ) : (
          <Empty />
        )}
      </ReportBlock>

      <p
        className="m-0 pt-3 text-[11px] text-muted-foreground"
        style={{ border: 0, borderTop: '1px dashed #d9cfc2' }}
      >
        숫자는 문서를 만든 시점의 학습 로그 집계값이고, 학습자는 익명 ID로만
        적었어요. 프리뷰의 학습 로그는 목데이터예요.
      </p>
    </div>
  );
}

function Empty() {
  return (
    <p className="m-0 rounded-xl bg-[#f7f7f9] p-4 text-sm text-muted-foreground">
      이 범위에는 학습 기록이 없어요.
    </p>
  );
}
