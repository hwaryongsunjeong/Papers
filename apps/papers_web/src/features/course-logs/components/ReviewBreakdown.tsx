import type { CourseAnalytics } from '@papers/schemas';

const labels = new Map(
  Object.entries({
    explanation: '설명·이해도',
    difficulty: '난이도·수준',
    structure: '강의 구성',
    pace: '진행 속도·분량',
    quality: '콘텐츠 품질',
    delivery: '강사 전달력',
    materials: '자료·교재',
    quiz: '퀴즈·평가',
    practice: '실습·활용성',
    media: '영상·음향',
    platform: '학습 시스템',
    feedback: '질문·피드백',
    outcome: '학습 성과',
  }),
);
type Reviews = CourseAnalytics['reviews'];
export function ReviewBreakdown({
  reviews,
  section = 'all',
}: {
  reviews: Reviews;
  section?: 'all' | 'sentiment' | 'aspects';
}) {
  const { analysis: a, aspects } = reviews;
  const byKey = new Map(aspects.map((row) => [row.aspect_key, row]));
  const rows = [...new Set([...labels.keys(), ...byKey.keys()])]
    .map((key) => {
      const item = byKey.get(key);
      const positive = item?.positive_reviews ?? 0,
        negative = item?.negative_reviews ?? 0;
      return {
        key,
        label: labels.get(key) ?? key,
        positive,
        negative,
        total: positive + negative,
      };
    })
    .sort((x, y) => y.total - x.total);
  const max = rows[0].total;
  const sentiments = [
    ['긍정', a.positive, 'bg-teal-600'],
    ['중립', a.neutral, 'bg-slate-400'],
    ['부정', a.negative, 'bg-rose-500'],
  ] as const;
  return (
    <div className="grid min-w-0 gap-4 text-sm tabular-nums">
      {section !== 'aspects' && (
        <>
          {' '}
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <strong>분석 완료 {a.completed}건</strong>
            <span className="text-xs text-muted-foreground">
              대기 {a.pending}건
            </span>
            <span
              className={
                a.failed
                  ? 'text-xs font-medium text-rose-700'
                  : 'text-xs text-muted-foreground'
              }
            >
              실패 {a.failed}건
            </span>
          </div>
          {!!a.completed && (
            <div>
              <div
                aria-hidden
                className="mb-2 flex h-2 overflow-hidden rounded-full bg-muted"
              >
                {sentiments.map(([name, value, color]) => (
                  <span
                    key={name}
                    className={color}
                    style={{ width: (value / a.completed) * 100 + '%' }}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                {sentiments.map(([name, value, color]) => (
                  <span className="inline-flex items-center gap-1.5" key={name}>
                    <i aria-hidden className={'size-2 rounded-full ' + color} />
                    {name} {value}건
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      {!!a.completed
        ? section !== 'sentiment' && (
            <>
              {' '}
              {max ? (
                <div
                  className={
                    section === 'all'
                      ? 'grid gap-2 border-t border-border/60 pt-4'
                      : 'grid gap-2'
                  }
                >
                  <div className="flex justify-between text-xs font-medium">
                    <span>항목별 후기 수</span>
                    <span className="flex gap-4">
                      <span className="w-10 text-right text-teal-800">
                        긍정
                      </span>
                      <span className="w-10 text-right text-rose-700">
                        부정
                      </span>
                    </span>
                  </div>
                  {rows.map((r) => (
                    <div
                      key={r.key}
                      className="flex min-w-0 items-center gap-2 text-xs"
                    >
                      <span className="w-24 shrink-0 [overflow-wrap:anywhere]">
                        {r.label}
                      </span>
                      <span
                        aria-hidden
                        className="flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
                      >
                        <span
                          className="bg-teal-600"
                          style={{ width: (r.positive / max) * 100 + '%' }}
                        />
                        <span
                          className="bg-rose-500"
                          style={{ width: (r.negative / max) * 100 + '%' }}
                        />
                      </span>
                      <span className="flex gap-4 text-right">
                        <span className="w-10">
                          <span className="sr-only">긍정 </span>
                          {r.positive}
                        </span>
                        <span className="w-10">
                          <span className="sr-only">부정 </span>
                          {r.negative}
                        </span>
                      </span>
                    </div>
                  ))}
                  <p className="m-0 mt-1 text-xs leading-relaxed text-muted-foreground">
                    한 후기에서 여러 항목을 언급하거나 같은 항목에 긍정과 부정을
                    모두 표현할 수 있어요.
                  </p>
                </div>
              ) : (
                <p className="m-0 text-xs text-muted-foreground">
                  완료된 후기에서 항목별 평가를 찾지 못했어요.
                </p>
              )}
            </>
          )
        : section !== 'sentiment' && (
            <p className="m-0 text-sm text-muted-foreground">
              {a.pending || a.failed
                ? '분석이 완료되면 감정 분포와 항목별 반응이 표시돼요.'
                : '이 기간에 등록된 후기가 없어요.'}
            </p>
          )}
    </div>
  );
}
