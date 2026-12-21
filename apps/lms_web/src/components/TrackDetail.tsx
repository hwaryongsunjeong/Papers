'use client';
import { useCallback } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ChevronRight,
  FileQuestion,
  PlayCircle,
} from 'lucide-react';
import { getTrack } from '@/lib/catalog/api';
import { useCatalog } from '@/lib/catalog/use-catalog';
import { clock, formatDuration } from '@/lib/course';
import { CatalogFeedback } from './CatalogFeedback';
import { CourseThumb } from './CourseThumb';
import { difficultyLabel, trackThumb } from './TrackCard';
import { Stars } from './Stars';
import { Reviews } from './Reviews';
import { TrackLearning } from './TrackLearning';

export function TrackDetail({ id }: { id: string }) {
  const load = useCallback((signal: AbortSignal) => getTrack(id, signal), [id]);
  const { data: track, error, retry } = useCatalog(id, load, true);
  if (!track) return <CatalogFeedback error={error} retry={retry} />;
  return (
    <>
      <section className="bg-[#faf6ef] text-ink">
        <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0">
            <nav
              aria-label="위치"
              className="flex items-center gap-1 text-xs text-sub"
            >
              <Link href="/courses" className="text-inherit no-underline">
                강좌
              </Link>
              <ChevronRight size={13} />
              <Link
                href={`/courses?category_id=${track.category_id}`}
                className="text-inherit no-underline"
              >
                {track.category_name}
              </Link>
              <ChevronRight size={13} />
              <span>{track.grade_label}</span>
            </nav>
            <div className="mt-4 flex gap-2 text-xs">
              <span className="rounded-md bg-white px-2 py-1 font-bold text-ink">
                {difficultyLabel[track.difficulty]}
              </span>
              {track.retired_at && (
                <span className="rounded-md bg-white px-2 py-1 font-bold text-ink">
                  종료된 강좌
                </span>
              )}
              {track.badge && (
                <span className="rounded-md bg-brand text-white px-2 py-1">
                  {track.badge}
                </span>
              )}
            </div>
            <h1 className="mb-0 mt-3 text-3xl font-extrabold leading-tight">
              {track.title}
            </h1>
            {track.subtitle && (
              <p className="mb-0 mt-2 text-sub">{track.subtitle}</p>
            )}
            <p className="mt-5 text-sm text-sub">
              {track.instructor_name ?? '강사 미등록'}
            </p>
            <div className="flex flex-wrap gap-2">
              {track.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-black/15 px-3 py-1 text-xs"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
          <div className="hidden overflow-hidden rounded-2xl lg:block">
            <CourseThumb course={trackThumb(track)} large />
          </div>
        </div>
      </section>
      <nav
        aria-label="강좌 정보"
        className="sticky top-16 z-20 border-b border-line bg-white"
      >
        <div className="mx-auto flex max-w-[1200px] gap-7 px-5">
          <a
            href="#intro"
            className="py-4 text-sm font-semibold text-sub no-underline"
          >
            강좌 소개
          </a>
          <a
            href="#curriculum"
            className="py-4 text-sm font-semibold text-sub no-underline"
          >
            커리큘럼
          </a>
          <a
            href="#reviews"
            className="py-4 text-sm font-semibold text-sub no-underline"
          >
            수강평 {track.review_count}
          </a>
        </div>
      </nav>
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 pt-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-12">
          <section id="intro" className="scroll-mt-32">
            <h2 className="text-xl font-bold">강좌 소개</h2>
            <div className="space-y-3 text-[15px] leading-7 text-sub">
              {track.description.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                { title: '이런 걸 배워요', items: track.goals },
                { title: '이런 분께 추천해요', items: track.audience },
              ].map((group) => (
                <section
                  key={group.title}
                  className="rounded-2xl bg-surface p-5"
                >
                  <h3 className="m-0 text-sm font-bold">{group.title}</h3>
                  <ul className="mt-3 list-none space-y-2 p-0">
                    {group.items.map((item, i) => (
                      <li key={i} className="flex gap-2 text-sm leading-6">
                        <CheckCircle2
                          size={17}
                          className="mt-1 shrink-0 text-brand"
                          aria-hidden
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <div className="mt-8 rounded-2xl border border-line p-5">
              <h3 className="m-0 text-sm font-bold">
                {track.instructor_name ?? '강사 미등록'}
              </h3>
              {track.instructor_bio && (
                <p className="mb-0 text-sm leading-6 text-sub">
                  {track.instructor_bio}
                </p>
              )}
            </div>
          </section>
          <section id="curriculum" className="scroll-mt-32">
            <h2 className="text-xl font-bold">커리큘럼</h2>
            <p className="text-sm text-sub">
              섹션 {track.counts.sections}개 · 영상 {track.counts.videos}개 ·
              퀴즈 {track.counts.quizzes}개
            </p>
            <div className="space-y-4">
              {track.sections.map((section) => (
                <details
                  open={section === track.sections[0]}
                  key={section.section_id}
                  className="overflow-hidden rounded-2xl border border-line"
                >
                  <summary className="cursor-pointer bg-surface px-5 py-4 text-[15px] font-bold">
                    {section.title}
                  </summary>
                  <ol className="m-0 list-none p-0">
                    {section.contents.map((content) => (
                      <li
                        key={content.content_id}
                        className="relative flex items-center gap-3 border-t hover:bg-surface border-line px-5 py-4"
                      >
                        {content.content_type === 'video' ? (
                          <PlayCircle
                            size={20}
                            className="shrink-0 text-brand"
                            aria-hidden
                          />
                        ) : (
                          <FileQuestion
                            size={20}
                            className="shrink-0 text-brand"
                            aria-hidden
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="m-0 text-sm font-semibold">
                            {track.retired_at ? (
                              content.title
                            ) : (
                              <Link
                                className="after:absolute after:inset-0 hover:text-brand"
                                href={`/courses/${id}/${content.content_type === 'video' ? 'videos' : 'quizzes'}/${content.content_id}`}
                              >
                                {content.title}
                              </Link>
                            )}
                          </p>
                          {content.content_type === 'video' &&
                            content.summary &&
                            !content.summary.includes('https://') && (
                              <p className="mt-1 text-xs text-sub">
                                {content.summary}
                              </p>
                            )}
                        </div>
                        <span className="shrink-0 text-xs text-sub">
                          {content.content_type === 'video'
                            ? clock(content.duration_sec)
                            : `${content.question_count}문항`}
                        </span>
                      </li>
                    ))}
                  </ol>
                </details>
              ))}
            </div>
          </section>
          <Reviews
            count={track.review_count}
            rating={track.rating_average}
            trackId={id}
            onSaved={retry}
          />
        </div>
        <aside className="order-first space-y-4 lg:order-last lg:sticky lg:top-36 lg:self-start">
          <div className="rounded-2xl border border-line bg-white p-6 shadow-[0_12px_32px_#1b1d290f]">
            <h2 className="m-0 text-lg font-bold">강좌 정보</h2>
            <TrackLearning track={track} />
            <dl className="mt-5 hidden space-y-4 text-sm lg:block">
              {[
                ['난이도', difficultyLabel[track.difficulty]],
                [
                  '수업 영상',
                  `${track.counts.videos}개 · ${formatDuration(track.counts.video_sec)}`,
                ],
                [
                  '섹션 퀴즈',
                  `${track.counts.quizzes}개 · ${track.counts.questions}문항`,
                ],
                ['업데이트', track.updated_label ?? '미등록'],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3">
                  <dt className="text-sub">{label}</dt>
                  <dd className="m-0 text-right font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-line pt-4 text-sm text-sub">
              {track.rating_average === null ? (
                '아직 수강평이 없어요.'
              ) : (
                <div className="flex gap-2">
                  <Stars rating={track.rating_average} />
                  {track.rating_average.toFixed(1)} · 수강평{' '}
                  {track.review_count}개
                </div>
              )}
            </div>
          </div>
          <Link
            href="/courses?mine=1"
            className="block rounded-xl bg-surface px-5 py-4 text-sm text-sub no-underline"
          >
            내 학습 보기
          </Link>
        </aside>
      </div>
    </>
  );
}
