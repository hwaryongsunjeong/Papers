import { notFound } from 'next/navigation';
import { CourseLogList } from '@/features/course-logs/components/CourseLogList';
import { ServiceGate } from '@/features/course-logs/components/ServiceGate';

// 서비스팀 강좌 로그: 과목 목록. 미니 LMS 연동 전까지 더미 데이터를 쓴다.
export default async function Page({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  if (key !== 'service') notFound();
  return (
    <ServiceGate>
      <CourseLogList />
    </ServiceGate>
  );
}
