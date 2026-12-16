'use client';
import { useCallback, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { lmsDifficultySchema, type LmsTrackQuery } from '@papers/schemas';
import { getCategories, getTracks } from '@/lib/catalog/api';
import { useCatalog } from '@/lib/catalog/use-catalog';
import { CatalogFeedback } from './CatalogFeedback';
import { TrackCard, difficultyLabel } from './TrackCard';
import { cn } from '@/lib/cn';
const DemoCourseBrowser = dynamic(() =>
  import('./DemoCourseBrowser').then((m) => m.DemoCourseBrowser),
);
export function CourseBrowser() {
  const params = useSearchParams();
  if (params.get('mine') === '1')
    return (
      <>
        <p
          role="status"
          className="mx-auto max-w-[1200px] px-5 pt-4 text-sm text-sub"
        >
          내 학습은 이 브라우저에 저장된 시연용 진도입니다.
        </p>
        <DemoCourseBrowser />
      </>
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
  return (
    <div className="mx-auto max-w-[1200px] px-5 pt-8">
      <section className="rounded-3xl bg-gradient-to-r from-[#2f2fa8] via-brand to-[#7c6cf6] px-8 py-10 text-white sm:px-12">
        <p className="m-0 text-sm text-white/80">
          영상과 퀴즈로 배우는 미니 LMS
        </p>
        <h1 className="mb-0 mt-3 text-3xl font-extrabold">
          매일 조금씩, 배우는 즐거움
        </h1>
        <p className="mb-0 mt-3 text-sm text-white/80">
          과목과 난이도에 맞는 강좌를 찾아보세요.
        </p>
      </section>
      <section className="mt-10" aria-labelledby="catalog-title">
        <h2 id="catalog-title" className="text-xl font-bold">
          {query ? `“${query}” 검색 결과` : '전체 강좌'}
        </h2>
        <form action="/courses" className="my-5 flex gap-2">
          {category && (
            <input type="hidden" name="category_id" value={category} />
          )}
          {difficulty && (
            <input type="hidden" name="difficulty" value={difficulty} />
          )}
          <label className="flex min-w-0 flex-1 flex-col gap-2 text-sm font-semibold">
            강좌 검색
            <input
              key={query}
              name="q"
              maxLength={200}
              defaultValue={query}
              placeholder="강좌명, 강사, 태그 검색"
              className="min-h-11 rounded-xl border border-line bg-white px-4 font-normal"
            />
          </label>
          <button
            className="min-h-11 self-end rounded-xl bg-brand px-5 font-semibold text-white"
            type="submit"
          >
            검색
          </button>
        </form>
        <div className="flex flex-wrap gap-2" aria-label="과목 필터">
          {[{ id: '', name: '전체' }, ...(data?.categories ?? [])].map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={navigating}
              aria-pressed={(data?.selected ?? category) === c.id}
              onClick={() => setParam('category_id', c.id)}
              className={cn(
                'min-h-11 rounded-full border px-4 text-sm font-semibold',
                (data?.selected ?? category) === c.id
                  ? 'border-ink bg-ink text-white'
                  : 'border-line text-sub',
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
        <label className="my-5 flex items-center gap-3 border-b border-line pb-4 text-sm font-semibold">
          난이도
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
          {data && (
            <span className="ml-auto text-sub" role="status">
              강좌 {data.tracks.length}개
            </span>
          )}
        </label>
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
