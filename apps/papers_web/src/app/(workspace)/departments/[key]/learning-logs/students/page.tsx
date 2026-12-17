import { notFound } from 'next/navigation';
import { LearningDashboard } from '@/features/learning/components/LearningDashboard';

// 서비스팀 학생 로그: 학습 로그 대시보드(기획서 v8 "학습 로그 대시보드와 문서 생성").
// 로그인 세션은 Document 집계 API, 명시적 프리뷰는 화면 확인용 데이터를 쓴다.
export default async function Page({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  if (key !== 'service') notFound();
  return <LearningDashboard />;
}
