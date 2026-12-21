import type { CourseAnalytics } from '@papers/schemas';
import { Panel, PanelTitle, SectionTitle } from './parts';
import { ReviewBreakdown } from './ReviewBreakdown';

export function CourseMetrics({
  data,
  preview = false,
}: {
  data: CourseAnalytics;
  preview?: boolean;
}) {
  const { stages, questions, reviews, coverage } = data;
  return (
    <>
      <section id={preview ? undefined : 'flow'} className="scroll-mt-24">
        <SectionTitle title="학습 흐름" meta="단계별 도달 · 완료" />
        <Panel>
          {stages.length
            ? stages.map((s) => (
                <div
                  className="flex flex-wrap justify-between gap-2 border-b border-border/60 py-3 text-sm last:border-0"
                  key={s.content_id}
                >
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    {s.title}
                  </span>
                  <span className="tabular-nums">
                    도달 {s.reached_learners}명 · 완료 {s.completed_learners}명
                  </span>
                </div>
              ))
            : '집계된 학습 단계가 없어요.'}
        </Panel>
      </section>
      <section id={preview ? undefined : 'quiz'} className="scroll-mt-24">
        <SectionTitle title="퀴즈 분석" meta="문항별 정답률" />
        <Panel>
          {questions.length
            ? questions.map((q) => (
                <div
                  key={JSON.stringify([q.content_id, q.question_id])}
                  className="flex flex-wrap justify-between gap-2 border-b border-border/60 py-3 text-sm last:border-0"
                >
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    {q.prompt}
                  </span>
                  <span className="tabular-nums">
                    {q.correct_rate === null
                      ? '응답 없음'
                      : q.correct_rate + '%'}{' '}
                    · 응답 {q.responses}건
                  </span>
                </div>
              ))
            : '집계된 문항이 없어요.'}
          {Boolean(coverage.missing_details || coverage.invalid_details) && (
            <p className="text-xs text-muted-foreground">
              일부 상세 로그가 누락되어 결과가 달라질 수 있어요.
            </p>
          )}
        </Panel>
      </section>
      <section id={preview ? undefined : 'reviews'} className="scroll-mt-24">
        <SectionTitle title="수강 후기" meta={data.course.reviews + '건'} />
        <div className="grid gap-4 @min-[860px]/analysis:grid-cols-[2fr_3fr]">
          <div className="grid min-w-0 gap-4">
            <Panel>
              <PanelTitle
                title="별점 분포"
                meta={
                  data.course.average_rating !== null
                    ? '평균 ' + data.course.average_rating.toFixed(1) + '점'
                    : undefined
                }
              />
              {reviews.rating_distribution
                .slice()
                .sort((a, b) => b.rating - a.rating)
                .map((r) => (
                  <div
                    key={r.rating}
                    className="flex items-center gap-3 py-1.5 text-xs tabular-nums"
                  >
                    {r.rating}점{' '}
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-amber-400"
                        style={{
                          width:
                            (r.count / Math.max(1, data.course.reviews)) * 100 +
                            '%',
                        }}
                      />
                    </span>
                    <span className="min-w-10 text-right">{r.count}건</span>
                  </div>
                ))}
            </Panel>
            <Panel>
              <PanelTitle title="감정 분포" />
              <ReviewBreakdown reviews={reviews} section="sentiment" />
            </Panel>
          </div>
          <Panel>
            <PanelTitle title="항목별 반응" />
            <ReviewBreakdown reviews={reviews} section="aspects" />
          </Panel>
        </div>
      </section>
    </>
  );
}
