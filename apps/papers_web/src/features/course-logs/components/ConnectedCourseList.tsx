'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Search, CalendarRange } from 'lucide-react';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { Button, Input, FormSelect } from '@/components/ui';
import { PageTitle } from '@/components/common/PageTitle';
import { pageLayouts } from '@/components/common/pageLayouts';
import { courseListOptions } from '../api/analytics';
import { CourseFreshness } from './CourseFreshness';
import { kstDate, kstTime } from '@/features/learning/utils/live-format';
import { StatStrip, formatNumber } from './parts';
import { improvementCourses, improvementKey } from '../api/improvements-v2';

export function ConnectedCourseList() {
  const session = useAuthenticatedIdentity()!;
  const [category, setCategory] = useState('전체'),
    [search, setSearch] = useState(''),
    [sort, setSort] = useState('title');
  const query = useInfiniteQuery({
    queryKey: [...improvementKey, session.user.id, 'courses'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => improvementCourses(pageParam, signal),
    getNextPageParam: (p) => p.next_cursor ?? undefined,
    retry: false,
  });
  const dashboard = useQuery(courseListOptions(session.user.id));
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const tracks = dashboard.data?.items.filter(
    (t) => !t.lifecycle || t.lifecycle === 'active',
  );
  const byId = new Map(tracks?.map((t) => [t.track_id, t]));
  const reviewCount = tracks?.reduce((sum, t) => sum + t.reviews, 0);
  const rating =
    reviewCount && tracks?.every((t) => t.rating_sum !== undefined)
      ? (
          tracks.reduce((sum, t) => sum + t.rating_sum!, 0) / reviewCount
        ).toFixed(1)
      : '—';
  const total = tracks?.every((t) => t.review_analysis)
    ? tracks.reduce(
        (v, t) => {
          const a = t.review_analysis!;
          return {
            completed: v.completed + a.completed,
            positive: v.positive + a.positive,
            pending: v.pending + a.pending,
            failed: v.failed + a.failed,
          };
        },
        { completed: 0, positive: 0, pending: 0, failed: 0 },
      )
    : undefined;
  const shown = items
    .filter(
      (c) =>
        (category === '전체' || c.category_name === category) &&
        c.title.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
    )
    .sort((a, b) =>
      sort === 'students'
        ? (byId.get(b.track_id)?.cohort_learners ?? -1) -
          (byId.get(a.track_id)?.cohort_learners ?? -1)
        : a.title.localeCompare(b.title, 'ko'),
    );
  return (
    <div
      data-workspace
      data-view="강좌 로그"
      className={pageLayouts.courseLogs}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>강좌 로그</PageTitle>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f3f6] px-3 py-1.5 text-xs text-muted-foreground">
          <CalendarRange size={13} />
          {dashboard.data
            ? `${kstDate(dashboard.data.period.from)} ~ ${kstDate(new Date(Date.parse(dashboard.data.period.to) - 1).toISOString())} · 갱신 ${kstTime(dashboard.data.refreshed_at)}`
            : dashboard.isError
              ? '집계 오류'
              : '집계를 불러오는 중…'}
        </span>
      </header>
      <StatStrip
        items={[
          {
            label: '수강 시작',
            value: tracks
              ? formatNumber(tracks.reduce((s, t) => s + t.cohort_learners, 0))
              : '—',
            unit: tracks ? '명' : '',
            sub: '선택 기간에 처음 수강한 학습자·강좌 기준',
          },
          {
            label: '전체 완강률',
            value:
              tracks && tracks.some((t) => t.cohort_learners)
                ? Math.round(
                    (tracks.reduce((s, t) => s + t.completed_learners, 0) /
                      tracks.reduce((s, t) => s + t.cohort_learners, 0)) *
                      100,
                  )
                : '—',
            unit: tracks?.some((t) => t.cohort_learners) ? '%' : '',
            sub: tracks
              ? `완강 ${tracks.reduce((s, t) => s + t.completed_learners, 0)}명`
              : '집계 준비 중',
          },
          {
            label: '평균 별점',
            value: rating,
            sub: reviewCount === undefined ? '' : '후기 ' + reviewCount + '건',
          },
          {
            label: '후기 긍정률',
            value: total?.completed
              ? Math.round((total.positive / total.completed) * 100) + '%'
              : '—',
            sub: total ? '분석 완료 ' + total.completed + '건 기준' : '',
          },
        ]}
      />
      {dashboard.data && (
        <CourseFreshness refreshedAt={dashboard.data.refreshed_at} />
      )}
      {dashboard.isError && (
        <div role="alert" className="text-sm text-muted-foreground">
          집계를 불러오지 못했어요. 새로고침으로 다시 시도해 주세요.
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          {total
            ? '후기 분석 대기 ' +
              total.pending +
              '건 · 실패 ' +
              total.failed +
              '건'
            : '분석 상태 미집계'}
        </span>
        <Button
          variant="outline"
          disabled={dashboard.isFetching}
          onClick={() => void dashboard.refetch()}
        >
          새로고침
        </Button>
      </div>
      <section aria-labelledby="catalog-title">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2
            id="catalog-title"
            className="m-0 text-base font-bold tracking-tight"
          >
            과목별 현황
          </h2>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <label className="relative">
              <span className="sr-only">강좌 검색</span>
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="강좌 검색"
                className="h-9 w-52 pl-8"
              />
            </label>
            <FormSelect
              aria-label="정렬"
              value={sort}
              onValueChange={setSort}
              className="w-44"
            >
              <option value="title">강좌 이름순</option>
              <option value="students">수강생 많은 순</option>
            </FormSelect>
          </div>
        </div>
        <div
          role="tablist"
          aria-label="분류"
          className="mb-3 flex gap-1.5 overflow-x-auto [scrollbar-width:none]!"
        >
          {['전체', ...new Set(items.map((c) => c.category_name))].map(
            (name) => (
              <button
                key={name}
                role="tab"
                aria-selected={category === name}
                onClick={() => setCategory(name)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${category === name ? 'bg-[#1f1f24] text-white' : 'bg-[#f3f3f6] text-muted-foreground hover:text-foreground'}`}
              >
                {name}
              </button>
            ),
          )}
        </div>
        <div className="overflow-hidden rounded-xl border border-border/60 bg-white">
          <div
            aria-hidden
            className="hidden @min-[860px]/logs:grid grid-cols-[minmax(0,2.4fr)_80px_minmax(150px,1.3fr)_110px_80px_120px] gap-4 border-b border-border/60 bg-[#fafafb] px-5 py-2.5 text-xs text-muted-foreground"
          >
            {[
              '강좌',
              '수강생',
              '완강률',
              '별점',
              '후기 긍정',
              '분석 완료 / 전체',
            ].map((x) => (
              <span key={x}>{x}</span>
            ))}
          </div>
          {query.isPending ? (
            <p role="status" className="py-16 text-center">
              강좌를 불러오는 중…
            </p>
          ) : query.isError ? (
            <div role="alert" className="p-5">
              {query.error.message}
              <Button onClick={() => void query.refetch()}>다시 시도</Button>
            </div>
          ) : (
            <ul className="m-0 list-none p-0">
              {shown.map((c) => {
                const track = byId.get(c.track_id);
                const a = track?.review_analysis;
                return (
                  <li
                    key={c.track_id}
                    className="border-b border-border/50 last:border-0"
                  >
                    <Link
                      href={
                        '/departments/service/learning-logs/courses/' +
                        encodeURIComponent(c.track_id)
                      }
                      className="grid gap-x-4 gap-y-2 px-5 py-4 text-foreground no-underline transition-colors hover:bg-[#fafafb] @min-[860px]/logs:grid-cols-[minmax(0,2.4fr)_80px_minmax(150px,1.3fr)_110px_80px_120px] @min-[860px]/logs:items-center"
                    >
                      <div className="min-w-0">
                        <p className="m-0 truncate text-sm font-semibold">
                          {c.title}
                        </p>
                        <p className="m-0 mt-0.5 truncate text-xs text-muted-foreground">
                          {c.category_name} ·{' '}
                          {(
                            {
                              basic: '초급',
                              intermediate: '중급',
                              advanced: '고급',
                            } as Record<string, string>
                          )[c.difficulty] ?? c.difficulty}
                        </p>
                      </div>
                      <span className="text-sm tabular-nums @min-[860px]/logs:text-right">
                        <span className="@min-[860px]/logs:hidden">
                          수강 시작{' '}
                        </span>
                        {track ? track.cohort_learners + '명' : '—'}
                      </span>
                      <span className="text-sm">
                        <span className="@min-[860px]/logs:hidden">
                          완강률{' '}
                        </span>
                        {track?.completion_rate != null
                          ? track.completion_rate + '%'
                          : '—'}
                      </span>
                      <span className="text-sm">
                        <span className="@min-[860px]/logs:hidden">별점 </span>
                        {track?.average_rating?.toFixed(1) ?? '—'}
                      </span>
                      <span className="text-sm">
                        <span className="@min-[860px]/logs:hidden">
                          후기 긍정{' '}
                        </span>
                        {a?.completed
                          ? Math.round((a.positive / a.completed) * 100) + '%'
                          : '—'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        <span className="@min-[860px]/logs:hidden">
                          분석 완료 / 전체{' '}
                        </span>
                        {track
                          ? (a?.completed ?? '—') + ' / ' + track.reviews + '건'
                          : '—'}
                        {a?.failed ? (
                          <span className="block text-rose-700">
                            실패 {a.failed}건
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
              {!shown.length && (
                <li className="py-16 text-center text-sm text-muted-foreground">
                  조건에 맞는 강좌가 없어요.
                </li>
              )}
            </ul>
          )}
        </div>
        {query.hasNextPage && (
          <Button
            variant="outline"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            강좌 더 보기
          </Button>
        )}
      </section>
    </div>
  );
}
