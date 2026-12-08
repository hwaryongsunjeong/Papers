import { notFound } from 'next/navigation';
import { DepartmentLibrary } from '@/features/department/components/DepartmentLibrary';
export default async function Page({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  if (key !== 'service' && key !== 'lab') notFound();
  return <DepartmentLibrary department={key} kind="templates" />;
}
