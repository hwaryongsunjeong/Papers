import { DepartmentDocumentViewer } from '@/features/department/components/DepartmentDocumentViewer';
export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DepartmentDocumentViewer key={id} id={id} />;
}
