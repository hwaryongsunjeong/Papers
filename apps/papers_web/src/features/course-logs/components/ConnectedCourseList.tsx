'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Search, CalendarRange } from 'lucide-react';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { Button, Input, FormSelect } from '@/components/ui';
import { PageTitle } from '@/components/common/PageTitle';
import { pageLayouts } from '@/components/common/pageLayouts';
import { learningDashboardV2Options } from '@/features/learning/api/dashboard-v2';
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
  const dashboard = useQuery(
    learningDashboardV2Options(session.user.id, { period: 'd30' }),
  );
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const tracks = dashboard.data?.tracks;
  const shown = items
    .filter(
      (c) =>
        (category === '전체' || c.category_name === category) &&
        c.title.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
    )
    .sort((a, b) =>
      sort === 'students'
        ? (tracks?.find((t) => t.track_id === b.track_id)?.learners ?? -1) -
          (tracks?.find((t) => t.track_id === a.track_id)?.learners ?? -1)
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
            : '집계를 불러오는 중…'}
        </span>
      </header>
      <StatStrip
        items={[
          {
            label: '수강 시작',
            value: tracks
              ? formatNumber(tracks.reduce((s, t) => s + t.learners, 0))
              : '—',
            unit: tracks ? '명' : '',
            sub: '선택 기간에 처음 수강한 학습자·강좌 기준',
          },
          {
            label: '전체 완강률',
            value:
              tracks && tracks.some((t) => t.learners)
                ? Math.round(
                    (tracks.reduce((s, t) => s + t.completed, 0) /
                      tracks.reduce((s, t) => s + t.learners, 0)) *
                      100,
                  )
                : '—',
            unit: tracks?.some((t) => t.learners) ? '%' : '',
            sub: tracks
              ? `완강 ${tracks.reduce((s, t) => s + t.completed, 0)}명`
              : '집계 준비 중',
          },
          { label: '평균 별점', value: '—', sub: '후기 집계 준비 중' },
          { label: '확인 필요', value: '—', sub: '개선 포인트 분석 준비 중' },
        ]}
      />
      {dashboard.isError && (
        <div role="alert" className="text-sm text-muted-foreground">
          집계를 불러오지 못했어요.{' '}
          <Button variant="ghost" onClick={() => void dashboard.refetch()}>
            다시 시도
          </Button>
        </div>
      )}
      <section aria-labelledby="attention-title">
        <h2
          id="attention-title"
          className="m-0 mb-3 text-base font-bold tracking-tight"
        >
          먼저 확인할 과목
        </h2>
        <div className="grid gap-3 @min-[860px]/logs:grid-cols-3">
          {['완강률', '학습 단계', '후기'].map((label) => (
            <div
              key={label}
              className="flex min-w-0 flex-col rounded-xl border border-border/60 bg-white p-4"
            >
              <span className="text-xs text-muted-foreground">{label}</span>
              <p className="mt-2 text-base font-bold">분석 준비 중</p>
              <p className="mt-1.5 text-xs text-muted-foreground">
                분석 결과가 준비되면 확인할 과목을 표시해요.
              </p>
            </div>
          ))}
        </div>
      </section>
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
              '완강률 (│ 비교 기준)',
              '별점',
              '후기 긍정',
              '개선 포인트',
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
                const track = tracks?.find((t) => t.track_id === c.track_id);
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
                        {track ? `${track.learners}명` : '—'}
                      </span>
                      <span className="text-sm">
                        {track?.learners
                          ? `${Math.round((track.completed / track.learners) * 100)}%`
                          : '—'}
                      </span>
                      <span className="text-sm text-muted-foreground">—</span>
                      <span className="text-sm text-muted-foreground">—</span>
                      <span className="text-xs text-muted-foreground">
                        분석 준비 중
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
