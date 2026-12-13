'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import {
  ArrowRight,
  LayoutGrid,
  ListChecks,
  PlayCircle,
  SearchX,
  Sparkles,
} from 'lucide-react';
import { categories, courses } from '@/data/courses';
import { learner } from '@/data/learner';
import type { Course, Level } from '@/data/types';
import { cn } from '@/lib/cn';
import { courseProgress, lessonHref, lessonsOf } from '@/lib/course';
import { useCompleted } from '@/lib/progress';
import { CourseCard } from './CourseCard';
import { CourseThumb, categoryIcon } from './CourseThumb';

const levels: ('전체' | Level)[] = ['전체', '입문', '초급', '중급'];
const types = [
  { key: 'all', label: '전체' },
  { key: 'video', label: '영상 강좌' },
  { key: 'quiz', label: '퀴즈 강좌' },
] as const;
type TypeKey = (typeof types)[number]['key'];
const sorts = {
  popular: {
    label: '인기순',
    by: (a: Course, b: Course) => b.students - a.students,
  },
  rating: {
    label: '평점순',
    by: (a: Course, b: Course) => b.rating - a.rating,
  },
  recent: {
    label: '최신순',
    by: (a: Course, b: Course) => b.updatedAt.localeCompare(a.updatedAt),
  },
} as const;

/** 강좌 목록: 배너, 이어서 학습하기, 카테고리·난이도·정렬 필터, 강좌 카드 */
export function CourseBrowser() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const progress = useCompleted();
  const [level, setLevel] = useState<'전체' | Level>('전체');
  const [sort, setSort] = useState<keyof typeof sorts>('popular');
  const query = params.get('q')?.trim() ?? '';
  const category = params.get('category') ?? '전체';
  const mine = params.get('mine') === '1';
  const typeParam = params.get('type');
  const type: TypeKey =
    typeParam === 'video' || typeParam === 'quiz' ? typeParam : 'all';

  const setParam = (name: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    router.replace(`${pathname}${next.size ? `?${next}` : ''}`, {
      scroll: false,
    });
  };

  const enrolled = courses.filter((c) => progress.enrolled(c.id));
  const shown = courses
    .filter((c) => !mine || progress.enrolled(c.id))
    .filter((c) => type === 'all' || c.kind === type)
    .filter((c) => category === '전체' || c.category === category)
    .filter((c) => level === '전체' || c.level === level)
    .filter(
      (c) =>
        !query ||
        [c.title, c.subtitle, c.instructor.name, ...c.tags]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort(sorts[sort].by);

  return (
    <div className="mx-auto max-w-[1200px] px-5 pt-8">
      {!query && !mine && (
        <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-r from-[#2f2fa8] via-brand to-[#7c6cf6] px-8 py-10 text-white sm:px-12">
          <span className="absolute -top-20 right-24 -z-10 size-72 rounded-full bg-white/10" />
          <span className="absolute -bottom-24 right-0 -z-10 size-64 rounded-full bg-white/10" />
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <Sparkles size={13} />
              겨울방학 집중 학습
            </span>
            <h1 className="mt-4 mb-0 text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">
              하루 30분이면 충분해요.
              <br />
              방학 동안 한 학기를 미리 끝내요
            </h1>
            <p className="mt-3 mb-0 text-sm text-white/80">
              짧은 영상과 바로 푸는 퀴즈로, {learner.name}님의 학습을 이어
              가세요.
            </p>
          </div>
          <div className="pointer-events-none absolute top-1/2 right-10 hidden w-56 -translate-y-1/2 rotate-3 overflow-hidden rounded-2xl shadow-2xl ring-4 ring-white/20 lg:block">
            <CourseThumb course={courses[4]} />
          </div>
        </section>
      )}

      {!query && !mine && enrolled.length > 0 && (
        <section className="mt-10" aria-labelledby="continue-title">
          <div className="mb-4 flex items-end justify-between">
            <h2 id="continue-title" className="m-0 text-xl font-bold">
              이어서 학습하기
            </h2>
            <button
              type="button"
              onClick={() => setParam('mine', '1')}
              className="inline-flex items-center gap-1 text-sm font-semibold text-sub hover:text-ink"
            >
              내 학습 전체 <ArrowRight size={15} />
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {enrolled.map((course) => {
              const done = progress.completed(course.id);
              const next =
                lessonsOf(course).find((l) => !done.includes(l.id)) ??
                lessonsOf(course)[0];
              const percent = courseProgress(course, done);
              return (
                <Link
                  key={course.id}
                  href={lessonHref(course.id, next)}
                  className="group flex items-center gap-4 rounded-2xl border border-line p-3 text-ink no-underline transition-shadow hover:shadow-[0_8px_24px_#1b1d2914]"
                >
                  <div className="w-28 shrink-0 overflow-hidden rounded-xl">
                    <CourseThumb course={course} compact />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="m-0 line-clamp-1 text-sm font-bold group-hover:text-brand">
                      {course.title}
                    </p>
                    <p className="m-0 mt-1 flex items-center gap-1 truncate text-xs text-sub">
                      <PlayCircle size={12} className="shrink-0" />
                      {next.title}
                    </p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface">
                      <div
                        className="h-full rounded-full bg-brand"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <p className="m-0 mt-1 text-[11px] font-semibold text-brand">
                      {percent}% 완료
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-12" aria-labelledby="catalog-title">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <h2 id="catalog-title" className="m-0 text-xl font-bold">
            {mine ? '내 학습' : query ? `"${query}" 검색 결과` : '전체 강좌'}
          </h2>
          <div
            role="tablist"
            aria-label="강좌 종류"
            className="flex gap-1 rounded-xl bg-surface p-1"
          >
            {types.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={type === key}
                onClick={() => setParam('type', key === 'all' ? null : key)}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors',
                  type === key
                    ? 'bg-white text-ink shadow-sm'
                    : 'text-sub hover:text-ink',
                )}
              >
                {key === 'video' && <PlayCircle size={15} />}
                {key === 'quiz' && <ListChecks size={15} />}
                {label}
                <span className="text-xs font-medium text-sub tabular-nums">
                  {key === 'all'
                    ? courses.length
                    : courses.filter((c) => c.kind === key).length}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div
          role="tablist"
          aria-label="카테고리"
          className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]"
        >
          {categories.map((name) => {
            const Icon = name === '전체' ? LayoutGrid : categoryIcon[name];
            const active = category === name;
            return (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() =>
                  setParam('category', name === '전체' ? null : name)
                }
                className={cn(
                  'flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
                  active
                    ? 'border-ink bg-ink text-white'
                    : 'border-line bg-white text-sub hover:border-sub/40 hover:text-ink',
                )}
              >
                <Icon size={15} />
                {name}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3 border-b border-line pb-4">
          <div
            className="flex gap-1 rounded-lg bg-surface p-1"
            role="radiogroup"
            aria-label="난이도"
          >
            {levels.map((name) => (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={level === name}
                onClick={() => setLevel(name)}
                className="rounded-md px-3 py-1.5 text-xs font-semibold text-sub aria-checked:bg-white aria-checked:text-ink aria-checked:shadow-sm"
              >
                {name}
              </button>
            ))}
          </div>
          {(mine || query) && (
            <button
              type="button"
              onClick={() => router.replace(pathname, { scroll: false })}
              className="text-xs font-semibold text-brand"
            >
              전체 강좌 보기
            </button>
          )}
          <span className="ml-auto text-sm text-sub">
            {shown.length}개 강좌
          </span>
          <select
            aria-label="정렬"
            value={sort}
            onChange={(e) => setSort(e.target.value as keyof typeof sorts)}
            className="h-9 rounded-lg border border-line bg-white px-3 text-sm outline-none"
          >
            {Object.entries(sorts).map(([value, s]) => (
              <option key={value} value={value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {shown.length ? (
          <div className="mt-6 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
            {shown.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                progress={
                  progress.enrolled(course.id)
                    ? courseProgress(course, progress.completed(course.id))
                    : undefined
                }
              />
            ))}
          </div>
        ) : (
          <div className="mt-6 grid place-items-center gap-3 rounded-2xl bg-surface py-20 text-center text-sm text-sub">
            <SearchX size={32} />
            조건에 맞는 강좌가 없어요. 다른 검색어나 카테고리를 골라 보세요.
          </div>
        )}
      </section>
    </div>
  );
}
