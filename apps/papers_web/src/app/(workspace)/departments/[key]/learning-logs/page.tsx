import { notFound, redirect } from 'next/navigation';

// 로그는 서비스팀 메뉴다. 그룹 주소로 들어오면 학생 로그로 보낸다.
export default async function Page({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  if (key !== 'service') notFound();
  redirect('/departments/service/learning-logs/students');
}
