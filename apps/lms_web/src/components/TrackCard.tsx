import Link from 'next/link';
import type { LmsTrackSummary } from '@papers/schemas';
import { CourseThumb } from './CourseThumb';
import { Stars } from './Stars';
import { formatDuration } from '@/lib/course';
export const difficultyLabel = {
  basic: '초급',
  intermediate: '중급',
  advanced: '고급',
};
export function trackThumb(track: LmsTrackSummary) {
  return {
    id: track.track_id,
    title: track.title,
    category: track.category_name,
    grade: track.grade_label ?? '',
    theme: track.thumbnail_theme ?? 'indigo',
  };
}
export function TrackCard({ track }: { track: LmsTrackSummary }) {
  return (
    <Link
      href={`/courses/${track.track_id}`}
      className="group flex min-w-0 flex-col text-ink no-underline"
    >
      <div className="overflow-hidden rounded-xl">
        <CourseThumb course={trackThumb(track)} />
      </div>
      <h3 className="mb-1 mt-3 text-[17px] tracking-tight font-bold group-hover:text-brand">
        {track.title}
      </h3>
      <p className="my-1 text-xs text-sub">
        {track.instructor_name ?? '강사 미등록'}
      </p>
      <p className="my-1 text-xs text-sub">
        영상 {track.counts.videos}개 · 퀴즈 {track.counts.quizzes}개 ·{' '}
        {formatDuration(track.counts.video_sec)}
      </p>
      <p className="my-1 flex items-center gap-2 text-xs text-sub">
        {track.rating_average === null ? (
          '아직 수강평이 없어요'
        ) : (
          <>
            <Stars rating={track.rating_average} size={12} />
            {track.rating_average.toFixed(1)} ({track.review_count})
          </>
        )}
      </p>
      <div className="mt-2 flex gap-2 text-xs">
        <span className="rounded-md bg-surface px-2 py-1">
          {difficultyLabel[track.difficulty]}
        </span>
        {track.badge && (
          <span className="rounded-md bg-brand-soft px-2 py-1 text-brand">
            {track.badge}
          </span>
        )}
      </div>
    </Link>
  );
}
