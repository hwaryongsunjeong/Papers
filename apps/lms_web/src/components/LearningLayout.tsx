'use client';
import { usePathname } from 'next/navigation';
import { Reviews } from './Reviews';
import { LessonNav } from './LessonNav';
import { Puppy } from './Artwork';
import Link from 'next/link';
import { useCallback, useEffect, type ReactNode } from 'react';
import { getTrack } from '@/lib/catalog/api';
import { useCatalog } from '@/lib/catalog/use-catalog';
import { courseStart } from '@/lib/learning';
import type { Course } from '@/data/types';
import { LearningSession } from './LearningSession';
import { useLearner } from './LearnerProvider';
import { LearnerPicker } from './LearnerPicker';
import { LearnProgress, LearnSidebar } from './LearnSidebar';
export function LearningLayout({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const lessonId = usePathname().split('/').at(-1) ?? '';
  const load = useCallback((signal: AbortSignal) => getTrack(id, signal), [id]);
  const state = useCatalog(id, load, true);
  const { selected, enrollments, enrollmentError, retryEnrollments } =
    useLearner();
  const track = state.data;
  useEffect(() => {
    if (selected?.user_id && track?.track_content_id && !track.retired_at)
      courseStart(selected.user_id, track.track_content_id);
  }, [selected?.user_id, track?.track_content_id, track?.retired_at]);
  if (state.error && !track)
    return (
      <div role="alert">
        강좌를 불러오지 못했습니다.
        <button className="min-h-11 px-4 text-brand" onClick={state.retry}>
          다시 연결
        </button>
      </div>
    );
  if (!track) return <p role="status">강좌를 불러오고 있어요.</p>;
  if (
    track.retired_at &&
    !enrollments?.some((e) => e.track_id === track.track_id)
  )
    return (
      <div className="mx-auto max-w-lg p-6">
        <LearnerPicker />
        {enrollmentError ? (
          <button onClick={retryEnrollments}>수강 현황 다시 불러오기</button>
        ) : (
          <p role="status">
            {selected && !enrollments
              ? '수강 현황을 불러오고 있어요.'
              : '종료된 강좌는 기존 수강생만 학습할 수 있어요.'}
          </p>
        )}
        <Link href={`/courses/${track.track_id}`} className="text-brand">
          강좌 상세로 돌아가기
        </Link>
      </div>
    );
  // Presentation adapter for the existing sidebar/chat; no answer keys are sent to the client.
  const course: Course = {
    id: track.track_id,
    title: track.title,
    subtitle: track.subtitle ?? '',
    category: track.category_name as Course['category'],
    grade: track.grade_label ?? '',
    level: '초급',
    instructor: {
      name: track.instructor_name ?? '',
      intro: track.instructor_bio ?? '',
    },
    rating: track.rating_average ?? 0,
    reviewCount: track.review_count,
    students: 0,
    updatedAt: track.updated_label ?? '',
    tags: track.tags,
    theme: 'indigo',
    description: track.description,
    goals: track.goals,
    audience: track.audience,
    reviews: [],
    sections: track.sections.map((s) => ({
      id: s.section_id,
      title: s.title,
      lessons: s.contents.map((c) =>
        c.content_type === 'video'
          ? {
              kind: 'video',
              id: c.content_id,
              title: c.title,
              seconds: c.duration_sec,
              summary: c.summary ?? '',
            }
          : {
              kind: 'quiz',
              id: c.content_id,
              title: c.title,
              questions: [],
              questionCount: c.question_count,
            },
      ),
    })),
  };
  return (
    <LearningSession>
      <div className="flex min-h-dvh flex-col bg-white">
        <header className="sticky top-0 z-30 flex min-h-14 flex-wrap items-center gap-3 border-b border-line bg-white px-4">
          <Link
            href={'/courses/' + id}
            className="min-w-0 flex-1 truncate text-sm font-semibold"
          >
            <span className="mr-3 text-lg text-brand">←</span>
            {track.title}
          </Link>
          <LearnProgress course={course} />
          <LearnerPicker />
        </header>
        <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_376px]">
          <main className="min-w-0 px-4 py-5 sm:px-8 lg:py-8">
            <div className="mx-auto max-w-[1060px]">
              <div className="mb-4 flex items-center justify-between lg:hidden">
                <a
                  href="#tools"
                  className="flex items-center gap-2 text-sm font-bold"
                >
                  <Puppy size={28} />
                  커리큘럼 · 바둑이
                </a>
                <a className="text-sm text-sub" href="#reviews">
                  수강평 {track.review_count}
                </a>
              </div>
              {children}
              <LessonNav course={course} lessonId={lessonId} />
              <div className="mt-10 border-t border-line pt-8">
                <Reviews
                  trackId={id}
                  count={track.review_count}
                  rating={track.rating_average}
                  onSaved={state.retry}
                />
              </div>
            </div>
          </main>
          <LearnSidebar key={selected?.user_id} course={course} />
        </div>
      </div>
    </LearningSession>
  );
}
