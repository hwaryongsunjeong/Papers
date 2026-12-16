'use client';
import type { ReactNode } from 'react';
import { useLearner } from './LearnerProvider';
export function LearningSession({ children }: { children: ReactNode }) {
  const {
    selected,
    learners,
    error,
    retry,
    enrollments,
    enrollmentError,
    retryEnrollments,
  } = useLearner();
  if (error || enrollmentError)
    return (
      <div role="alert" className="p-6">
        학습 정보를 불러올 수 없습니다.{' '}
        <button
          type="button"
          onClick={error ? retry : retryEnrollments}
          className="min-h-11 px-4 text-brand"
        >
          다시 연결
        </button>
      </div>
    );
  if (learners && !learners.length)
    return (
      <p role="status" className="p-6">
        선택할 수 있는 학습자가 없습니다.
      </p>
    );
  if (!selected || !enrollments)
    return (
      <p role="status" className="p-6">
        체험 학습자를 불러오고 있어요.
      </p>
    );
  return (
    <div key={selected.user_id} className="contents">
      {children}
    </div>
  );
}
