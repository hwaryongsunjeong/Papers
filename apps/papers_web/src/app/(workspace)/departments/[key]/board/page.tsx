import { notFound } from 'next/navigation';
import { DepartmentBoard } from '@/features/department/components/DepartmentBoard';
import {
  departmentName,
  type DepartmentKey,
} from '@/features/department/utils/identity';

export default async function DepartmentBoardPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  if (!Object.hasOwn(departmentName, key)) notFound();
  return <DepartmentBoard key={key} department={key as DepartmentKey} />;
}
