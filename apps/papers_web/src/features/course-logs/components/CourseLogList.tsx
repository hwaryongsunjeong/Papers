'use client';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { ConnectedCourseList } from './ConnectedCourseList';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarRange, Search, SearchX } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { pageLayouts } from '@/components/common/pageLayouts';
import { FormSelect, Input } from '@/components/ui';
import { useEnter } from '@/lib/motion/use-enter';
import { cn } from '@/lib/utils';
import { courseLogs, period } from '../data/courseLogs';
import type { CourseCategory, CourseLog } from '../types';
import {
  buildInsights,
  comparisonBase,
  completionRate,
  ratingStats,
} from '../utils/analysis';
import { CompletionBar } from './charts';
import {
  ConfidenceBadge,
  StatStrip,
  Stars,
  formatDate,
  formatNumber,
  tone,
} from './parts';

const categories: ('전체' | CourseCategory)[] = [
  '전체',
  '수학',
  '영어',
  '과학',
  '코딩',
  '국어',
];
const sorts = {
  completion: '완강률 낮은 순',
  students: '수강생 많은 순',
  rating: '별점 낮은 순',
  signals: '개선 포인트 많은 순',
} as const;
type SortKey = keyof typeof sorts;

type Row = {
  course: CourseLog;
  completion: number;
  base: { label: string; value: number };
  rating: ReturnType<typeof ratingStats>;
  insights: ReturnType<typeof buildInsights>;
};

export const courseHref = (id: string) =>
  `/departments/service/learning-logs/courses/${id}`;

export function PeriodChip() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f3f6] px-3 py-1.5 text-xs text-muted-foreground">
      <CalendarRange size={13} />
      {formatDate(period.from)} ~ {formatDate(period.to)} · 매일 09:00 집계
    </span>
  );
}

/** 강좌 로그: 과목 목록 */
export function CourseLogList() {
  const session = useAuthenticatedIdentity();
  return session ? <ConnectedCourseList /> : <PreviewCourseLogList />;
}
function PreviewCourseLogList() {
  const root = useRef<HTMLDivElement>(null);
  useEnter(root, { y: 10, duration: 0.4 });
  const [category, setCategory] = useState<(typeof categories)[number]>('전체');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('completion');

  const rows: Row[] = useMemo(
    () =>
      courseLogs.map((course) => ({
        course,
        completion: completionRate(course),
        base: comparisonBase(course, courseLogs),
        rating: ratingStats(course.reviews),
        insights: buildInsights(course, courseLogs),
      })),
    [],
  );

  const students = rows.reduce((s, r) => s + r.course.started, 0);
  const completed = rows.reduce((s, r) => s + r.course.completed, 0);
  const reviews = rows.flatMap((r) => r.course.reviews);
  const averageRating =
    reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  const attention = rows.filter((r) => r.insights.length);
  const highlights = attention
    .map((r) => ({ row: r, insight: r.insights[0] }))
    .sort(
      (a, b) =>
        Number(b.insight.confidence === '높음') -
          Number(a.insight.confidence === '높음') ||
        a.row.completion - b.row.completion,
    )
    .slice(0, 3);

  const shown = rows
    .filter((r) => category === '전체' || r.course.category === category)
    .filter((r) =>
      [r.course.title, r.course.instructor]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'completion'
        ? a.completion - b.completion
        : sort === 'students'
          ? b.course.started - a.course.started
          : sort === 'rating'
            ? a.rating.average - b.rating.average
            : b.insights.length - a.insights.length,
    );

  return (
    <div
      ref={root}
      data-workspace
      data-view="강좌 로그"
      className={pageLayouts.courseLogs}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>강좌 로그</PageTitle>
        <PeriodChip />
      </header>

      <StatStrip
        items={[
          {
            label: '수강 시작',
            value: formatNumber(students),
            unit: '명',
            sub: `강좌 ${rows.length}개`,
          },
          {
            label: '전체 완강률',
            value: Math.round((completed / students) * 100),
            unit: '%',
            sub: `완강 ${formatNumber(completed)}명`,
          },
          {
            label: '평균 별점',
            value: averageRating.toFixed(1),
            inline: <Stars value={averageRating} size={14} />,
            sub: `후기 ${reviews.length}건`,
          },
          {
            label: '확인 필요',
            value: attention.length,
            unit: '개 강좌',
            valueColor: attention.length ? tone.bad : undefined,
            sub: `개선 포인트 ${attention.reduce((s, r) => s + r.insights.length, 0)}개`,
          },
        ]}
      />

      {highlights.length > 0 && (
        <section aria-labelledby="attention-title">
          <h2
            id="attention-title"
            className="m-0 mb-3 text-base font-bold tracking-tight"
          >
            먼저 확인할 과목
          </h2>
          <div className="grid gap-3 @min-[860px]/logs:grid-cols-3">
            {highlights.map(({ row, insight }) => (
              <Link
                key={insight.id}
                href={courseHref(row.course.id)}
                className="group flex min-w-0 flex-col rounded-xl border border-border/60 bg-white p-4 text-foreground no-underline transition-shadow hover:shadow-[0_10px_28px_rgba(31,31,36,0.08)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-muted-foreground">
                    {row.course.category} · {row.course.instructor}
                  </span>
                  <ConfidenceBadge value={insight.confidence} />
                </div>
                <p className="m-0 mt-2 line-clamp-1 text-sm font-semibold">
                  {row.course.title}
                </p>
                <p className="m-0 mt-1.5 line-clamp-2 text-base font-bold leading-snug">
                  {insight.title}
                </p>
                <p
                  className="m-0 mt-2 line-clamp-1 text-xs font-medium"
                  style={{ color: tone.bad }}
                >
                  {insight.symptom}
                </p>
                <span className="mt-auto inline-flex items-center gap-1 pt-3 text-xs font-semibold text-primary">
                  분석 보기
                  <ArrowRight
                    size={13}
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="catalog-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2
            id="catalog-title"
            className="m-0 text-base font-bold tracking-tight"
          >
            과목별 현황
          </h2>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <label className="relative">
              <span className="sr-only">강좌·강사 검색</span>
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="강좌·강사 검색"
                className="h-9 w-52 pl-8"
              />
            </label>
            <FormSelect
              aria-label="정렬"
              value={sort}
              onValueChange={(v) => setSort(v as SortKey)}
              className="w-44"
            >
              {Object.entries(sorts).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </FormSelect>
          </div>
        </div>
        <div
          role="tablist"
          aria-label="분류"
          className="mb-3 flex gap-1.5 overflow-x-auto [scrollbar-width:none]!"
        >
          {categories.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={category === name}
              onClick={() => setCategory(name)}
              className={cn(
                'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                category === name
                  ? 'bg-[#1f1f24] text-white'
                  : 'bg-[#f3f3f6] text-muted-foreground hover:text-foreground',
              )}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="overflow-hidden rounded-xl border border-border/60 bg-white">
          <div
            aria-hidden
            className="hidden grid-cols-[minmax(0,2.4fr)_80px_minmax(150px,1.3fr)_110px_80px_120px] gap-4 border-b border-border/60 bg-[#fafafb] px-5 py-2.5 text-xs text-muted-foreground @min-[860px]/logs:grid"
          >
            <span>강좌</span>
            <span className="text-right">수강생</span>
            <span>완강률 (│ 비교 기준)</span>
            <span>별점</span>
            <span className="text-right">후기 긍정</span>
            <span>개선 포인트</span>
          </div>
          {shown.length ? (
            <ul className="m-0 list-none p-0">
              {shown.map((row) => (
                <li
                  key={row.course.id}
                  className="border-b border-border/50 last:border-0"
                >
                  <Link
                    href={courseHref(row.course.id)}
                    className="grid gap-x-4 gap-y-2 px-5 py-4 text-foreground no-underline transition-colors hover:bg-[#fafafb] @min-[860px]/logs:grid-cols-[minmax(0,2.4fr)_80px_minmax(150px,1.3fr)_110px_80px_120px] @min-[860px]/logs:items-center"
                  >
                    <div className="min-w-0">
                      <p className="m-0 truncate text-sm font-semibold">
                        {row.course.title}
                      </p>
                      <p className="m-0 mt-0.5 truncate text-xs text-muted-foreground">
                        {row.course.instructor} · {row.course.category} ·{' '}
                        {row.course.level}
                      </p>
                    </div>
                    <span className="text-sm tabular-nums @min-[860px]/logs:text-right">
                      <span className="text-muted-foreground @min-[860px]/logs:hidden">
                        수강생{' '}
                      </span>
                      {formatNumber(row.course.started)}명
                    </span>
                    <div title={`${row.base.label} ${row.base.value}%`}>
                      <CompletionBar
                        value={row.completion}
                        base={row.base.value}
                      />
                    </div>
                    <span className="flex items-center gap-1.5 text-sm tabular-nums">
                      <Stars value={row.rating.average} size={12} />
                      {row.rating.average.toFixed(1)}
                    </span>
                    <span className="text-sm tabular-nums @min-[860px]/logs:text-right">
                      <span className="text-muted-foreground @min-[860px]/logs:hidden">
                        후기 긍정{' '}
                      </span>
                      {row.rating.positiveShare}%
                    </span>
                    <span>
                      {row.insights.length ? (
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold"
                          style={{ background: tone.badSoft, color: tone.bad }}
                        >
                          확인 필요 {row.insights.length}
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold"
                          style={{
                            background: tone.goodSoft,
                            color: tone.good,
                          }}
                        >
                          양호
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid place-items-center gap-2 py-16 text-center text-sm text-muted-foreground">
              <SearchX size={28} />
              조건에 맞는 강좌가 없어요.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
