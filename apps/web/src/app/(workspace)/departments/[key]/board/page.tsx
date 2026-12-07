import { notFound } from 'next/navigation';
import { ComingSoon } from '@/features/department/components/ComingSoon';
import {
  departmentName,
  type DepartmentKey,
} from '@/features/department/model/identity';

// 부서 칸반 보드 자리표시. 본 화면은 칸반 작업에서 만든다 (기획서 v7 6장).
export default async function DepartmentBoard({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  if (!Object.hasOwn(departmentName, key)) notFound();
  return (
    <ComingSoon title={`${departmentName[key as DepartmentKey]} 칸반 보드`} />
  );
}
