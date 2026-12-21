'use client';
import { ReviewBreakdown } from './ReviewBreakdown';
import { kstDate } from '@/features/learning/utils/live-format';
import type { CourseReportData } from '@papers/schemas';
import type { ReactNode } from 'react';
import { ArrowRight, CircleHelp, Lightbulb, Lock } from 'lucide-react';
import { aspectLabels, timeLabel } from '../utils/analysis';
import type { CourseReport } from '../utils/report';
import {
  AspectBars,
  FunnelChart,
  ImpactMatrix,
  ImpactSummary,
  WatchCurve,
} from './charts';
import {
  ConfidenceBadge,
  Stars,
  formatDate,
  formatNumber,
  tone,
} from './parts';

/**
 * 과목 분석 리포트 문서(수정 불가). 저장된 스냅샷만으로 그리며,
 * 차트는 대시보드와 같은 부품이다. 리포트 미리보기도 이 화면을 그대로 쓴다.
 */
export function CourseReportDocument({ report }: { report: CourseReport }) {
  const { course, summary } = report;
  const gap = summary.completion - summary.base.value;
  return (
    <div className="@container/report grid gap-8" data-course-report>
      <header className="rounded-2xl bg-[#f6f2ee] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-primary">
            서비스팀 · 과목 분석 리포트
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] text-muted-foreground">
            <Lock size={11} /> 정형 문서 · 수정 불가
          </span>
        </div>
        <h2 className="mt-5 mb-2 text-2xl font-bold tracking-tight">
          {course.title}
        </h2>
        <p className="m-0 text-xs text-muted-foreground">
          {course.instructor} · {course.category} · {course.level}
          {course.outline &&
            ` · 섹션 ${course.outline.sections}개 · 영상 ${course.outline.videos}개 · 퀴즈 ${course.outline.quizzes}개`}
        </p>
        <p className="m-0 mt-1 text-xs text-muted-foreground">
          집계 {formatDate(report.period.from)} ~ {formatDate(report.period.to)}{' '}
          · 생성 {formatDate(report.generatedAt)}
        </p>
      </header>

      <Block title="1. 요약">
        <dl className="m-0 grid grid-cols-2 overflow-hidden rounded-xl border border-border/70 @min-[640px]/report:grid-cols-4">
          <Cell label="별점 평균" first>
            <span className="flex items-center gap-2">
              {summary.rating.toFixed(1)}
              <Stars value={summary.rating} size={13} />
            </span>
            <Sub>후기 {summary.reviews}건</Sub>
          </Cell>
          <Cell label="수강 시작">
            {formatNumber(summary.started)}
            <Unit>명</Unit>
            <Sub>완강 {formatNumber(summary.completed)}명</Sub>
          </Cell>
          <Cell label="완강률">
            <span style={gap < 0 ? { color: tone.bad } : undefined}>
              {summary.completion}
              <Unit>%</Unit>
            </span>
            <Sub>
              {summary.base.label} {summary.base.value}% · {gap > 0 ? '+' : ''}
              {gap}%p
            </Sub>
          </Cell>
          <Cell label="후기 긍정 비율">
            {summary.positiveShare}
            <Unit>%</Unit>
            <Sub>부정 {100 - summary.positiveShare}%</Sub>
          </Cell>
        </dl>
      </Block>

      <Block title="2. 개선 포인트">
        {report.insights.length ? (
          <ol className="m-0 grid list-none gap-3 p-0">
            {report.insights.map((insight, i) => (
              <li
                key={insight.title}
                className="rounded-xl border border-border/70 p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">
                    {i + 1}
                  </span>
                  <ConfidenceBadge value={insight.confidence} />
                </div>
                <p className="m-0 mt-1.5 text-[15px] font-bold leading-snug">
                  {insight.title}
                </p>
                <p
                  className="m-0 mt-1 text-[13px] font-medium"
                  style={{ color: tone.bad }}
                >
                  {insight.symptom}
                </p>
                <ul className="m-0 mt-3 grid gap-1 pl-4 text-[13px] leading-relaxed text-[#3a3a42]">
                  {insight.evidence.map((e) => (
                    <li key={e.text}>
                      {e.text}
                      {e.quote && (
                        <q className="ml-1 text-muted-foreground">{e.quote}</q>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="mt-3 grid gap-2 @min-[640px]/report:grid-cols-2">
                  <p className="m-0 rounded-lg bg-[#f7f7f9] p-3 text-[13px] leading-relaxed">
                    <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                      <CircleHelp size={12} /> 원인 가설
                    </span>
                    {insight.hypothesis}
                  </p>
                  <div
                    className="rounded-lg p-3 text-[13px] leading-relaxed"
                    style={{ background: tone.goodSoft }}
                  >
                    <span
                      className="mb-1 flex items-center gap-1 text-xs font-semibold"
                      style={{ color: tone.good }}
                    >
                      <Lightbulb size={12} /> 개선 제안
                    </span>
                    <ol className="m-0 grid gap-1 pl-4">
                      {insight.suggestions.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="m-0 rounded-xl bg-[#f7f7f9] p-4 text-sm text-muted-foreground">
            기준을 넘는 신호가 없어요.
          </p>
        )}
      </Block>

      <Block title="3. 학습 흐름">
        <div className="grid gap-4 @min-[720px]/report:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <Figure title="단계별 남은 학생">
            <FunnelChart stages={report.stages} />
          </Figure>
          {report.video && (
            <Figure
              title={`영상 시청 곡선 · ${report.video.short} ${report.video.title}`}
              meta={timeLabel(report.video.seconds)}
            >
              <WatchCurve
                bins={report.video.bins}
                seconds={report.video.seconds}
                leaves={report.video.leaves}
                rewinds={report.video.rewinds}
                title={`${report.video.short} 시청 곡선`}
              />
            </Figure>
          )}
        </div>
      </Block>

      <Block title="4. 퀴즈">
        {report.quizItems.length ? (
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border/70 text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">문항</th>
                <th className="py-2 pr-3 font-medium">문제</th>
                <th className="py-2 pr-3 text-right font-medium">정답률</th>
                <th className="py-2 font-medium">가장 많은 오답</th>
              </tr>
            </thead>
            <tbody>
              {report.quizItems.map((item) => (
                <tr key={item.label} className="border-b border-border/50">
                  <td className="py-2 pr-3 whitespace-nowrap">{item.label}</td>
                  <td className="py-2 pr-3">{item.prompt}</td>
                  <td
                    className="py-2 pr-3 text-right font-semibold tabular-nums"
                    style={{ color: tone.bad }}
                  >
                    {item.correct}%
                  </td>
                  <td className="py-2">
                    ‘{item.topWrongChoice}’ · 오답의 {item.topWrongShare}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="m-0 text-sm text-muted-foreground">
            확인이 필요한 문항이 없어요.
          </p>
        )}
      </Block>

      <Block title="5. 후기">
        <div className="grid gap-4 @min-[720px]/report:grid-cols-2">
          <Figure title="항목별 반응">
            <AspectBars stats={report.aspects} />
          </Figure>
          <Figure title="별점 영향 × 만족도">
            <ImpactMatrix stats={report.aspects} />
            <ImpactSummary stats={report.aspects} />
          </Figure>
        </div>
        <div className="mt-4 grid gap-4 @min-[640px]/report:grid-cols-2">
          {(['positive', 'negative'] as const).map((polarity) => (
            <div key={polarity}>
              <p
                className="m-0 mb-2 text-xs font-semibold"
                style={{
                  color: polarity === 'positive' ? tone.good : tone.bad,
                }}
              >
                {polarity === 'positive' ? '긍정' : '부정'} 표현
              </p>
              <ol className="m-0 grid gap-1.5 pl-4 text-[13px] leading-relaxed">
                {report.keywords[polarity].map((k) => (
                  <li key={k.keyword}>
                    <strong>{k.keyword}</strong>{' '}
                    <span className="text-muted-foreground">
                      {aspectLabels[k.aspect]} · {k.count}회 · “{k.evidence}”
                    </span>
                  </li>
                ))}
                {!report.keywords[polarity].length && (
                  <li className="text-muted-foreground">없음</li>
                )}
              </ol>
            </div>
          ))}
        </div>
      </Block>

      <Block title="6. 개선 기록">
        {report.improvements.length ? (
          <ul className="m-0 grid list-none gap-2 p-0 text-[13px]">
            {report.improvements.map((item) => (
              <li
                key={item.date + item.action}
                className="rounded-lg bg-[#f7f7f9] px-3.5 py-2.5"
              >
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatDate(item.date)} · {item.status}
                </span>
                <p className="m-0 mt-1 font-medium">{item.action}</p>
                {item.effect && (
                  <p className="m-0 mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                    {item.effect.map((e) => (
                      <span
                        key={e.label}
                        className="inline-flex items-center gap-1"
                      >
                        {e.label} {e.before}
                        {e.unit}
                        <ArrowRight size={11} />
                        <strong style={{ color: tone.good }}>
                          {e.after}
                          {e.unit}
                        </strong>
                      </span>
                    ))}
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted-foreground">기록 없음</p>
        )}
      </Block>

      <p
        className="m-0 pt-3 text-[11px] text-muted-foreground"
        style={{ border: 0, borderTop: '1px dashed #d9cfc2' }}
      >
        숫자는 문서를 만든 시점의 학습 로그 집계값이고, 문장은 정해진 규칙으로
        만들었어요. LMS 데이터는 영상 외 목데이터예요.
      </p>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="m-0 mb-3 text-base font-bold tracking-tight">{title}</h3>
      {children}
    </section>
  );
}

function Figure({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: string;
  children: ReactNode;
}) {
  return (
    <figure className="m-0 min-w-0 rounded-xl border border-border/70 p-4">
      <figcaption className="mb-3 flex items-baseline gap-1.5 text-[13px] font-semibold">
        <span className="truncate">{title}</span>
        {meta && (
          <span className="shrink-0 text-xs font-normal text-muted-foreground">
            {meta}
          </span>
        )}
      </figcaption>
      {children}
    </figure>
  );
}

function Cell({
  label,
  first = false,
  children,
}: {
  label: string;
  first?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={
        first
          ? 'min-w-0 px-4 py-3.5'
          : 'min-w-0 border-l border-border/70 px-4 py-3.5 [&:nth-child(3)]:border-l-0 [&:nth-child(n+3)]:border-t @min-[640px]/report:[&:nth-child(3)]:border-l @min-[640px]/report:[&:nth-child(n+3)]:border-t-0'
      }
    >
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="m-0 mt-1 text-[22px] leading-tight font-bold tabular-nums">
        {children}
      </dd>
    </div>
  );
}

const Unit = ({ children }: { children: ReactNode }) => (
  <span className="ml-0.5 text-sm font-semibold text-muted-foreground">
    {children}
  </span>
);
const Sub = ({ children }: { children: ReactNode }) => (
  <span className="mt-1 block text-xs font-normal text-muted-foreground">
    {children}
  </span>
);

/** Production snapshots reuse the existing report blocks, spacing and colors. */
export function LiveCourseReportDocument({
  report,
}: {
  report: CourseReportData;
}) {
  const {
    analytics: a,
    insights,
    evidence,
    improvements,
    generated_at,
    text_source,
  } = report.data;
  const c = a.course;
  const percent = (v: number | null) => (v === null ? '—' : `${v}%`);
  const labels: Record<string, string> = {
    completion: '수강·완강',
    quiz: '퀴즈',
    reviews: '후기',
    coverage: '데이터 범위',
  };
  return (
    <div className="@container/report grid gap-8" data-course-report>
      <header className="rounded-2xl bg-[#f6f2ee] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-primary">
            서비스팀 · 과목 분석 리포트
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] text-muted-foreground">
            <Lock size={11} /> 정형 문서 · 수정 불가
          </span>
        </div>
        <h2 className="mt-5 mb-2 text-2xl font-bold tracking-tight">
          {c.title}
        </h2>
        <p className="m-0 text-xs text-muted-foreground">
          {c.category_name} ·{' '}
          {
            { basic: '입문', intermediate: '중급', advanced: '고급' }[
              c.difficulty
            ]
          }
        </p>
        <p className="m-0 mt-1 text-xs text-muted-foreground">
          집계 {kstDate(a.period.from)} ~{' '}
          {kstDate(new Date(Date.parse(a.period.to) - 1).toISOString())} · 생성{' '}
          {kstDate(generated_at)}
        </p>
      </header>
      <Block title="1. 요약">
        <dl className="m-0 grid grid-cols-2 overflow-hidden rounded-xl border border-border/70 @min-[640px]/report:grid-cols-4">
          <Cell label="별점 평균" first>
            {c.average_rating?.toFixed(1) ?? '—'}
            <Sub>후기 {c.reviews}건</Sub>
          </Cell>
          <Cell label="수강 시작">
            {formatNumber(c.cohort_learners)}
            <Unit>명</Unit>
            <Sub>완강 {formatNumber(c.completed_learners)}명</Sub>
          </Cell>
          <Cell label="완강률">
            {percent(c.completion_rate)}
            <Sub>동일 분류 {percent(a.category_benchmark.completion_rate)}</Sub>
          </Cell>
          <Cell label="평균 퀴즈 점수">
            {c.average_quiz_score ?? '—'}
            <Sub>응시 {c.quiz_attempts}회 · 재응시 포함</Sub>
          </Cell>
        </dl>
      </Block>
      <Block title="2. 개선 포인트">
        <ol className="m-0 grid list-none gap-3 p-0">
          {insights.map((i, index) => (
            <li
              key={i.evidence_id}
              className="rounded-xl border border-border/70 p-4"
            >
              <span className="text-xs font-semibold text-muted-foreground">
                {index + 1} · 원인 미확정
              </span>
              <p className="m-0 mt-1.5 text-[15px] font-bold leading-snug">
                {labels[i.evidence_id] ?? i.evidence_id}
              </p>
              <p className="m-0 mt-3 text-[13px] leading-relaxed text-[#3a3a42]">
                {evidence.find((e) => e.id === i.evidence_id)?.text}
              </p>
              <div className="mt-3 grid gap-2 @min-[640px]/report:grid-cols-2">
                <p className="m-0 rounded-lg bg-[#f7f7f9] p-3 text-[13px] leading-relaxed">
                  <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                    <CircleHelp size={12} /> 원인 가설
                  </span>
                  {i.hypothesis}
                </p>
                <div
                  className="rounded-lg p-3 text-[13px] leading-relaxed"
                  style={{ background: tone.goodSoft }}
                >
                  <span
                    className="mb-1 flex items-center gap-1 text-xs font-semibold"
                    style={{ color: tone.good }}
                  >
                    <Lightbulb size={12} /> 개선 제안
                  </span>
                  {i.suggestion}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </Block>
      <Block title="3. 학습 흐름">
        <Figure title="수업별 도달·완료 학생">
          <ul className="m-0 grid list-none gap-3 p-0 text-[13px]">
            {a.stages.map((s) => (
              <li key={s.content_id}>
                <span>{s.title}</span>
                <span className="float-right tabular-nums">
                  도달 {s.reached_learners}명 · 완료 {s.completed_learners}명
                </span>
                <div className="mt-1 h-2 rounded-full bg-[#f3f3f6]">
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{
                      width: `${s.reached_learners ? (s.completed_learners / s.reached_learners) * 100 : 0}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
          {!a.stages.length && (
            <p className="text-sm text-muted-foreground">
              학습 단계 데이터가 없어요.
            </p>
          )}
        </Figure>
      </Block>
      <Block title="4. 퀴즈">
        {a.questions.length ? (
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-border/70 text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">문제</th>
                <th className="py-2 pr-3 text-right font-medium">응답</th>
                <th className="py-2 text-right font-medium">정답률</th>
              </tr>
            </thead>
            <tbody>
              {a.questions.map((q) => (
                <tr
                  key={`${q.content_id}-${q.question_id}`}
                  className="border-b border-border/50"
                >
                  <td className="py-2 pr-3">{q.prompt}</td>
                  <td className="py-2 pr-3 text-right">{q.responses}</td>
                  <td className="py-2 text-right">{percent(q.correct_rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="m-0 text-sm text-muted-foreground">
            집계된 퀴즈 응답이 없어요.
          </p>
        )}
      </Block>
      <Block title="5. 후기">
        <div className="grid gap-4 @min-[720px]/report:grid-cols-2">
          <div className="grid gap-4">
            <Figure title="별점 분포">
              <ul className="m-0 grid list-none gap-2 p-0 text-[13px]">
                {a.reviews.rating_distribution.map((r) => (
                  <li key={r.rating}>
                    {r.rating}점{' '}
                    <span className="float-right">{r.count}건</span>
                  </li>
                ))}
              </ul>
            </Figure>
            <Figure title="감정 분포">
              <ReviewBreakdown reviews={a.reviews} section="sentiment" />
            </Figure>
          </div>
          <Figure title="항목별 반응">
            <ReviewBreakdown reviews={a.reviews} section="aspects" />
          </Figure>
        </div>
      </Block>
      <Block title="6. 개선 기록">
        {improvements.length ? (
          <ul className="m-0 grid list-none gap-2 p-0 text-[13px]">
            {improvements.map((i) => (
              <li key={i.id} className="rounded-lg bg-[#f7f7f9] px-3.5 py-2.5">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatDate(i.action_date)} ·{' '}
                  {i.status === 'completed' ? '완료' : '예정'}
                </span>
                <p className="m-0 mt-1 font-medium">{i.action}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted-foreground">기록 없음</p>
        )}
      </Block>
      <p
        className="m-0 pt-3 text-[11px] text-muted-foreground"
        style={{ border: 0, borderTop: '1px dashed #d9cfc2' }}
      >
        숫자는 생성 시점의 집계값입니다.{' '}
        {text_source === 'model'
          ? 'AI가 작성한 가설·제안은 확인이 필요해요.'
          : 'AI 분석 대신 기본 안내 문구를 표시하고 있어요.'}{' '}
        상세 기록 누락 {a.coverage.missing_details}건 · 부적합{' '}
        {a.coverage.invalid_details}건.
      </p>
    </div>
  );
}
