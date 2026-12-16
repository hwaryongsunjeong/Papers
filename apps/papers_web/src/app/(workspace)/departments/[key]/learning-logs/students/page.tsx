import { notFound } from 'next/navigation';
import { LearningDashboard } from '@/features/learning/components/LearningDashboard';

// 서비스팀 학생 로그: 학습 로그 대시보드(기획서 v8 "학습 로그 대시보드와 문서 생성").
// 미니 LMS 연동 전까지 프리뷰 데이터를 쓴다.
export default async function Page({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  if (key !== 'service') notFound();
  return <LearningDashboard />;
}
