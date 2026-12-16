'use client';
import { useLearner } from '@/components/LearnerProvider';
export function useCompleted() {
  const { enrollments } = useLearner();
  return {
    completed: (courseId: string) =>
      enrollments?.find((e) => e.track_id === courseId)
        ?.completed_content_ids ?? [],
    enrolled: (courseId: string) =>
      Boolean(enrollments?.some((e) => e.track_id === courseId)),
  };
}
