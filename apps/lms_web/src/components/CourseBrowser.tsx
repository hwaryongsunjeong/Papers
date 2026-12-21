'use client';
import { useCallback, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { lmsDifficultySchema, type LmsTrackQuery } from '@papers/schemas';
import { getCategories, getTracks } from '@/lib/catalog/api';
import { useCatalog } from '@/lib/catalog/use-catalog';
import { CatalogFeedback } from './CatalogFeedback';
import { TrackCard, difficultyLabel } from './TrackCard';
import { cn } from '@/lib/cn';
import { Studio } from './Artwork';
import { Motion } from './Motion';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { MyLearning } from './MyLearning';
export function CourseBrowser() {
  const params = useSearchParams();
  if (params.get('mine') === '1')
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-8">
        <MyLearning />
      </div>
    );
  return <CatalogBrowser />;
}
function CatalogBrowser() {
  const [navigating, startTransition] = useTransition();
  const params = useSearchParams(),
    router = useRouter(),
    pathname = usePathname();
  const query = params.get('q') ?? '';
  const category = params.get('category_id') ?? '';
  const legacyCategory = params.get('category') ?? '';
  const difficulty = params.get('difficulty') ?? '';
  const key = JSON.stringify([query, category, legacyCategory, difficulty]);
  const load = useCallback(
    async (signal: AbortSignal) => {
      const categories = await getCategories(signal);
      const selected =
        category || categories.items.find((c) => c.name === legacyCategory)?.id;
      const filter: LmsTrackQuery = {
        ...(query ? { q: query } : {}),
        ...(selected ? { category_id: selected } : {}),
        ...(difficulty
          ? { difficulty: lmsDifficultySchema.parse(difficulty) }
          : {}),
      };
      const tracks = await getTracks(filter, signal);
      return {
        categories: categories.items,
        tracks: tracks.items,
        selected: selected ?? '',
      };
    },
    [query, category, legacyCategory, difficulty],
  );
  const { data, error, retry } = useCatalog(key, load);
  const setParam = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    next.delete('category');
    if (value) next.set(name, value);
    else next.delete(name);
    startTransition(() => {
      router.push(`${pathname}${next.size ? `?${next}` : ''}`, {
        scroll: false,
      });
    });
  };
  const featured = data?.tracks.find((t) => t.track_id === 'js-basic');
  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-6 sm:px-5">
      {!query && !category && !difficulty && !legacyCategory && featured && (
        <Motion
          scene={featured.track_id}
          className="grid items-center overflow-hidden rounded-2xl bg-[#ffe39a] px-6 py-6 sm:grid-cols-[1fr_46%] sm:px-10 lg:px-16"
        >
          <div data-motion="">
            <p className="mb-3 text-sm font-bold text-[#84301d]">
              코딩 입문　/　{featured.instructor_name}
            </p>
            <h1 className="text-[30px] font-extrabold leading-[1.14] tracking-[-.045em] lg:text-[46px]">
              첫 코드부터 함수까지,
              <br />
              자바스크립트 기초
            </h1>
            <p className="mt-4 text-sm font-medium">
              영상 {featured.counts.videos}편 · 섹션 퀴즈{' '}
              {featured.counts.quizzes}회
            </p>
            <Link
              className="mt-6 inline-flex items-center gap-4 rounded-lg bg-ink px-5 py-3 text-sm font-bold text-white hover:bg-brand"
              href="/courses/js-basic"
            >
              강좌 살펴보기 <ArrowRight size={17} />
            </Link>
          </div>
          <div className="mx-auto w-full max-w-[245px] sm:max-w-none">
            <Studio />
          </div>
        </Motion>
      )}
      <section className="mt-8" aria-labelledby="catalog-title">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <h2
            id="catalog-title"
            className="break-all text-2xl font-extrabold tracking-tight"
          >
            {query ? '“' + query + '” 검색 결과' : '강좌 둘러보기'}{' '}
            {data && (
              <span className="ml-1 text-brand">{data.tracks.length}</span>
            )}
          </h2>
          <form
            action="/courses"
            className="flex w-full items-center rounded-lg border border-line px-3 focus-within:border-brand sm:max-w-xs"
          >
            {category && (
              <input type="hidden" name="category_id" value={category} />
            )}
            {difficulty && (
              <input type="hidden" name="difficulty" value={difficulty} />
            )}
            <input
              aria-label="강좌 검색"
              key={query}
              name="q"
              maxLength={200}
              defaultValue={query}
              placeholder="강좌명, 강사, 태그 검색"
              className="min-h-11 min-w-0 flex-1 text-sm outline-none"
            />
            <button
              aria-label="검색"
              className="grid size-10 place-items-center"
            >
              <Search size={18} />
            </button>
          </form>
        </div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" aria-label="과목 필터">
            {[{ id: '', name: '전체' }, ...(data?.categories ?? [])].map(
              (c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={navigating}
                  aria-pressed={(data?.selected ?? category) === c.id}
                  onClick={() => setParam('category_id', c.id)}
                  className={cn(
                    'min-h-10 rounded-full border px-4 text-sm font-semibold',
                    (data?.selected ?? category) === c.id
                      ? 'border-ink bg-ink text-white'
                      : 'border-line text-sub',
                  )}
                >
                  {c.name}
                </button>
              ),
            )}
          </div>
          <label className="flex items-center gap-2 text-sm text-sub">
            <select
              aria-label="난이도"
              disabled={navigating}
              value={difficulty}
              onChange={(e) => setParam('difficulty', e.target.value)}
              className="min-h-11 rounded-lg border border-line bg-white px-3"
            >
              <option value="">전체 난이도</option>
              {Object.entries(difficultyLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>{' '}
        {!data ? (
          <CatalogFeedback error={error} retry={retry} />
        ) : data.tracks.length ? (
          <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
            {data.tracks.map((track) => (
              <TrackCard key={track.track_id} track={track} />
            ))}
          </div>
        ) : (
          <p
            role="status"
            className="rounded-2xl bg-surface p-10 text-center text-sm text-sub"
          >
            조건에 맞는 강좌가 없어요. 다른 검색어나 과목을 골라 보세요.
          </p>
        )}
      </section>
    </div>
  );
}
