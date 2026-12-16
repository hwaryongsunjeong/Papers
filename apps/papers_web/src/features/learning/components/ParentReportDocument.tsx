'use client';
import { CircleAlert, MailCheck } from 'lucide-react';
import type { ParentReport } from '../utils/reports';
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

/**
 * 학부모용 학습 리포트 문서(수정 불가). 저장된 스냅샷만으로 그린다.
 * 원본 로그 필드(로그 ID·콘텐츠 ID·기기)는 담지 않는다.
 */
export function ParentReportDocument({ report }: { report: ParentReport }) {
  const started = report.courses.reduce((s, c) => s + c.started, 0);
  const completed = report.courses.reduce((s, c) => s + c.completed, 0);
  const hasLogs = Boolean(report.range.from);
  return (
    <div className="@container/report grid gap-8" data-learning-report="parent">
      <ReportCover
        label="서비스팀 · 학부모용 학습 리포트"
        title={`${report.learnerId} 학습자 학습 리포트`}
        meta={
          <>
            <p className="m-0">
              {hasLogs
                ? `학습 기간 ${dot(report.range.from)} ~ ${dot(report.range.to)}`
                : '학습 기록 없음'}{' '}
              · 생성 {dot(report.generatedAt)}
            </p>
            <p className="m-0 inline-flex items-center gap-1">
              {report.consent ? (
                <>
                  <MailCheck size={12} aria-hidden /> 보호자 전달 동의 확인됨
                  (보내기 직전에 다시 확인해요)
                </>
              ) : (
                <>
                  <CircleAlert size={12} aria-hidden /> 보호자 전달 동의 없음 ·
                  보호자에게 보낼 수 없어요
                </>
              )}
            </p>
          </>
        }
      />

      <p className="m-0 rounded-xl bg-[#f7f7f9] p-4 text-sm leading-relaxed">
        {report.summary}
      </p>

      <ReportBlock title="1. 요약">
        <ReportCells>
          <ReportCell label="학습한 콘텐츠" first>
            {started}
            <Unit>개</Unit>
          </ReportCell>
          <ReportCell label="완료한 콘텐츠">
            {completed}
            <Unit>개</Unit>
          </ReportCell>
          <ReportCell label="수강 강의">
            {report.courses.length}
            <Unit>개</Unit>
          </ReportCell>
          <ReportCell label="퀴즈 평균">
            {report.avgScore == null ? '–' : report.avgScore.toFixed(1)}
            {report.avgScore != null && <Unit>점</Unit>}
            <Sub>제출 {report.scores.length}회</Sub>
          </ReportCell>
        </ReportCells>
      </ReportBlock>

      <ReportBlock title="2. 강의별 진도">
        {report.courses.length ? (
          <ReportTable
            caption="강의별 진도"
            head={['강의', '학습한 콘텐츠', '완료', '평균 진도']}
            numeric={[1, 2, 3]}
            rows={report.courses.map((c) => [
              c.track,
              `${c.started}개`,
              `${c.completed}개`,
              <span key="p" className="inline-flex items-center gap-2">
                <ProgressBar
                  value={c.avgProgress}
                  label={`${c.track} 평균 진도`}
                />
                {c.avgProgress}%
              </span>,
            ])}
          />
        ) : (
          <Empty text="학습한 강의가 없어요." />
        )}
      </ReportBlock>

      <ReportBlock title="3. 퀴즈 점수">
        {report.scores.length ? (
          <ReportTable
            caption="퀴즈 점수"
            head={['날짜', '강의', '점수']}
            numeric={[2]}
            rows={report.scores.map((s) => [
              dot(s.date),
              s.track,
              `${s.score}점`,
            ])}
          />
        ) : (
          <Empty text="아직 제출한 퀴즈가 없어요." />
        )}
      </ReportBlock>

      <p
        className="m-0 pt-3 text-[11px] text-muted-foreground"
        style={{ border: 0, borderTop: '1px dashed #d9cfc2' }}
      >
        숫자는 문서를 만든 시점의 학습 로그 집계값이에요. 프리뷰의 학습 로그는
        목데이터예요.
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
