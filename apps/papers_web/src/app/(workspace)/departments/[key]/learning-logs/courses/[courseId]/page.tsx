import { notFound } from 'next/navigation';
import { CourseAnalysis } from '@/features/course-logs/components/CourseAnalysis';
import { ServiceGate } from '@/features/course-logs/components/ServiceGate';
import { findCourseLog } from '@/features/course-logs/data/courseLogs';

// 서비스팀 강좌 로그: 과목 분석 상세 (학습 흐름·퀴즈·후기·개선 기록)
export default async function Page({
  params,
}: {
  params: Promise<{ key: string; courseId: string }>;
}) {
  const { key, courseId } = await params;
  if (key !== 'service' || !findCourseLog(courseId)) notFound();
  return (
    <ServiceGate>
      <CourseAnalysis courseId={courseId} />
    </ServiceGate>
  );
}
