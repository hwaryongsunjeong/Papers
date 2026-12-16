'use client';
// 학부모용 리포트 미리보기(대화상자 안).

import { cn } from '@/lib/utils';
import type { LearnerSummary, LearningOverview } from '../schemas/learning';
import { num, pct, todayLabel, type LearningCalendar } from '../utils/format';

import { Columns } from './ColumnCharts';

export function ReportPreview({
  a,
  overview,
  weekEvents,
  cal,
}: {
  a: LearnerSummary;
  overview: LearningOverview;
  weekEvents?: number[];
  cal: LearningCalendar;
}) {
  const avg = a.quizzes ? a.scoreSum / a.quizzes : null;
  const top = a.tracks.slice(0, 5);
  const lead = top[0] ? overview.tracks[top[0].track] : null;
  const summary = `${cal.dayLabel(a.firstDay)}부터 ${cal.dayLabel(a.lastDay)}까지 콘텐츠 ${num(a.started)}개를 학습했고 ${num(a.completed)}개를 완료했어요.${lead ? ` 가장 많이 학습한 강의는 ${lead}예요.` : ''}${avg != null ? ` 퀴즈 평균은 ${avg.toFixed(1)}점이에요.` : ' 아직 제출한 퀴즈는 없어요.'}`;
  return (
    <article
      aria-label="리포트 미리보기"
      className="grid gap-3 rounded-xl border border-border bg-muted p-4"
    >
      <div className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span className="rounded-md bg-accent px-[7px] py-0.5 font-semibold text-primary">
          학부모용 학습 리포트
        </span>
        <span>Papers · 서비스팀</span>
      </div>
      <h3 className="text-[17px] font-bold">
        {a.id} 학습 리포트 — {todayLabel()}
      </h3>
      <p className="text-[13px] text-muted-foreground">
        기간 {cal.dayLabel(a.firstDay)} ~ {cal.dayLabel(a.lastDay)} · 완료율{' '}
        {pct(a.started ? a.completed / a.started : 0)}
      </p>
      {weekEvents && (
        <div>
          <small className="text-[13px] text-muted-foreground">
            주차별 학습
          </small>
          <Columns
            name="주차별 학습 이벤트"
            bins={weekEvents}
            label={(i) => String(i + 1)}
            tip={(n, i) => ({
              title: `${i + 1}주차`,
              rows: [{ label: '이벤트', value: `${num(n)}건` }],
            })}
            highlight={() => true}
            showValue={() => false}
            minHeight={90}
          />
        </div>
      )}
      <div className="grid gap-3">
        {top.map((t) => (
          <div
            key={t.track}
            className="grid grid-cols-[84px_minmax(0,1fr)_84px] items-center gap-2.5 text-[13px]"
          >
            <span>{overview.tracks[t.track]}</span>
            <span className="h-2 overflow-hidden rounded-[4px] bg-card">
              <i
                className="block h-full rounded-[4px] bg-primary"
                style={{ width: `${t.progress}%` }}
              />
            </span>
            <b className="text-right font-semibold whitespace-nowrap tabular-nums">
              {t.progress}% · {t.completed}/{t.started}
            </b>
          </div>
        ))}
      </div>
      <div>
        <small className="text-[13px] text-muted-foreground">
          최근 퀴즈 점수{avg != null ? ` · 평균 ${avg.toFixed(1)}점` : ''}
        </small>
        <div className="flex flex-wrap gap-1">
          {(a.recentScores.length
            ? a.recentScores.map(String)
            : ['제출 없음']
          ).map((s, i) => (
            <span
              key={i}
              className={cn(
                'rounded-md border border-border bg-card px-2 py-0.5 text-xs tabular-nums',
              )}
            >
              {s}
            </span>
          ))}
        </div>
      </div>
      <p className="text-[13px]">{summary}</p>
    </article>
  );
}
