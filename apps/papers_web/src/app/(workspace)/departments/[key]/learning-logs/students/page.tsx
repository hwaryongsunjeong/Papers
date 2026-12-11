import { notFound } from 'next/navigation';
import { ComingSoon } from '@/features/department/components/ComingSoon';

// 서비스팀 학생 로그 자리표시. 미니 LMS(apps/lms_web) 연결 후 대시보드로 바꾼다.
export default async function Page({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  if (key !== 'service') notFound();
  return <ComingSoon title="학생 로그" />;
}
