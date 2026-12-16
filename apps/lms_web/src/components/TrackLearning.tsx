'use client';
import Link from 'next/link';
import type { LmsTrackDetail } from '@papers/schemas';
import { useLearner } from './LearnerProvider';
export function TrackLearning({ track }: { track: LmsTrackDetail }) {
  const learner = useLearner();
  if (learner.error || learner.enrollmentError)
    return (
      <div role="alert" className="mt-4 text-sm text-sub">
        수강 현황을 불러올 수 없어요.
        <button
          type="button"
          className="min-h-11 px-3 text-brand"
          onClick={() => {
            if (learner.error) learner.retry();
            else learner.retryEnrollments();
          }}
        >
          다시 연결
        </button>
      </div>
    );
  if (learner.learners && !learner.learners.length)
    return (
      <p role="status" className="mt-4 text-sm text-sub">
        선택할 수 있는 학습자가 없습니다.
      </p>
    );
  if (!learner.selected || !learner.enrollments)
    return (
      <p role="status" className="mt-4 text-sm text-sub">
        수강 현황을 불러오고 있어요.
      </p>
    );
  const enrollment = learner.enrollments.find(
    (e) => e.track_id === track.track_id,
  );
  const contents = track.sections.flatMap((s) => s.contents);
  const next =
    contents.find((c) => c.content_id === enrollment?.last_content_id) ??
    contents.find(
      (c) => !enrollment?.completed_content_ids.includes(c.content_id),
    ) ??
    contents[0];
  return (
    <div className="mt-4">
      <p className="text-sm font-semibold">
        {learner.selected.name}
        {enrollment
          ? ` · ${enrollment.completed ? '완강' : '학습 중'} ${enrollment.progress}%`
          : ' · 아직 시작하지 않은 강좌'}
      </p>
      {enrollment && (
        <progress
          aria-label="강좌 학습 진도"
          value={enrollment.progress}
          max={100}
          className="h-2 w-full accent-brand"
        />
      )}
      {next && (
        <Link
          href={`/courses/${track.track_id}/${next.content_type === 'video' ? 'videos' : 'quizzes'}/${next.content_id}`}
          className="mt-4 block rounded-xl bg-brand px-5 py-3 text-center text-sm font-bold text-white no-underline"
        >
          {enrollment ? '이어서 학습 미리보기' : '학습 미리보기'}
        </Link>
      )}
      <p className="mt-3 text-xs leading-5 text-sub">
        수강 현황은 저장된 기록입니다. 미리보기에서 새로 완료한 수업은 이
        브라우저에만 저장됩니다.
      </p>
    </div>
  );
}
