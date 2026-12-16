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
const rate = (done: number, started: number) =>
  started ? Math.round((done / started) * 1000) / 10 : 0;

/**
 * 학습 로그 통합본 문서(수정 불가). 대시보드에서 만든 스냅샷만으로 그린다.
 * 만들기 대화상자의 미리보기와 문서 화면이 같은 컴포넌트를 쓴다.
 */
export function SummaryReportDocument({ report }: { report: SummaryReport }) {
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
            <p className="m-0">
              범위 {report.scope}
              {report.view === 'learner' && ' · 학습자 보기'}
            </p>
            <p className="m-0">
              집계 {dot(report.range.from)} ~ {dot(report.range.to)} · 생성{' '}
              {dot(report.generatedAt)}
            </p>
          </>
        }
      />

      <ReportBlock title="1. 핵심 지표">
        <ReportCells>
          {report.kpis.map((k, i) => (
            <ReportCell key={k.label} label={k.label} first={i === 0}>
              {k.value}
              {k.unit && <Unit>{k.unit}</Unit>}
              <Sub>
                {k.foot}
                {k.delta && (
                  <>
                    {' · '}
                    <span className="whitespace-nowrap">{k.delta}</span>
                  </>
                )}
              </Sub>
            </ReportCell>
          ))}
        </ReportCells>
      </ReportBlock>

      <ReportBlock title={`2. ${report.insightsTitle}`}>
        <ol className="m-0 grid list-none gap-3 p-0">
          {report.insights.map((insight) => (
            <li
              key={insight.label}
              className="rounded-xl border border-border/70 p-4"
            >
              <span className="text-xs font-semibold text-muted-foreground">
                {insight.label}
              </span>
              <p className="m-0 mt-1 text-[15px] leading-snug font-bold">
                {insight.text}
              </p>
              <p className="m-0 mt-1 text-[13px] leading-relaxed text-muted-foreground">
                {insight.detail}
              </p>
            </li>
          ))}
        </ol>
      </ReportBlock>

      <ReportBlock title="3. 강의별 완료">
        {report.tracks.length ? (
          <ReportTable
            caption="강의별 완료"
            head={['강의', '학습자', '시작', '완료', '완료율']}
            numeric={[1, 2, 3, 4]}
            rows={report.tracks.map((t) => {
              const value = rate(t.completed, t.started);
              return [
                t.track,
                `${num(t.learners)}명`,
                `${num(t.started)}건`,
                `${num(t.completed)}건`,
                <span key="r" className="inline-flex items-center gap-2">
                  <ProgressBar value={value} label={`${t.track} 완료율`} />
                  {value}%
                </span>,
              ];
            })}
          />
        ) : (
          <Empty />
        )}
        <p className="m-0 mt-2 text-xs text-muted-foreground">
          시작·완료는 학습자와 콘텐츠 한 쌍을 1건으로 셌어요. 대시보드 완료율과
          같은 기준이에요.
        </p>
      </ReportBlock>

      <ReportBlock title="4. 학습자별 기록">
        {report.learners.length ? (
          <ReportTable
            caption="학습자별 기록"
            head={[
              '학습자',
              '학습 기록',
              '학습한 콘텐츠',
              '완료',
              '퀴즈 제출',
              '퀴즈 평균',
            ]}
            numeric={[1, 2, 3, 4, 5]}
            rows={report.learners.map((l) => [
              l.id,
              `${num(l.events)}건`,
              `${num(l.started)}개`,
              `${num(l.completed)}개`,
              `${num(l.quizzes)}회`,
              score(l.avgScore),
            ])}
          />
        ) : (
          <Empty />
        )}
        {report.notes.map((note) => (
          <p key={note} className="m-0 mt-2 text-xs text-muted-foreground">
            {note}
          </p>
        ))}
      </ReportBlock>

      <p
        className="m-0 pt-3 text-[11px] text-muted-foreground"
        style={{ border: 0, borderTop: '1px dashed #d9cfc2' }}
      >
        숫자와 문장은 문서를 만든 시점의 학습 로그 대시보드 화면 값이고,
        학습자는 익명 ID로만 적었어요. 프리뷰의 학습 로그는 목데이터예요.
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
