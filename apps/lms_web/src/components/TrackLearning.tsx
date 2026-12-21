'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { courseStart } from '@/lib/learning';
import { LearningSaveStatus } from './LearningSaveStatus';
import type { LmsTrackDetail } from '@papers/schemas';
import { useLearner } from './LearnerProvider';
export function TrackLearning({ track }: { track: LmsTrackDetail }) {
  const learner = useLearner();
  const userId = learner.selected?.user_id;
  useEffect(() => {
    if (userId && !track.retired_at)
      courseStart(userId, track.track_content_id);
  }, [userId, track.track_content_id, track.retired_at]);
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
      <LearningSaveStatus />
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
      {track.retired_at && !enrollment ? (
        <button
          disabled
          className="mt-4 w-full rounded-xl bg-line px-5 py-3 text-sm font-bold text-sub"
        >
          신규 수강 종료
        </button>
      ) : (
        next && (
          <Link
            href={`/courses/${track.track_id}/${next.content_type === 'video' ? 'videos' : 'quizzes'}/${next.content_id}`}
            className="mt-4 block rounded-xl bg-brand px-5 py-3 text-center text-sm font-bold text-white no-underline"
          >
            {enrollment ? '이어서 학습하기' : '학습 시작하기'}
          </Link>
        )
      )}
      <p className="mt-3 text-xs leading-5 text-sub">
        학습 완료와 퀴즈 제출 결과가 수강 현황에 반영됩니다.
      </p>
    </div>
  );
}
