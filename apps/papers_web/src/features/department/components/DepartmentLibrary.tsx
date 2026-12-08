'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { SkeletonState } from '@/components/common/LoadingState';
import { Library } from '@/features/catalog/components/Library';
import { useDepartmentDocuments } from '../hooks/useDepartmentDocuments';
export function DepartmentLibrary({
  department,
  kind,
}: {
  department: 'service' | 'lab';
  kind: 'templates' | 'blocks';
}) {
  const repository = useDepartmentDocuments();
  const router = useRouter();
  const params = useSearchParams();
  if (!repository.ready) return <SkeletonState />;
  if (
    repository.identity.role === 'CEO' ||
    repository.identity.department !== department
  )
    return (
      <p>
        이 부서의 양식을 사용할 권한이 없어요. <Link href="/">홈으로</Link>
      </p>
    );
  return (
    <Library
      space={department}
      base={`/departments/${department}/documents`}
      kind={kind}
      initialQuery={params.get('template') ?? ''}
      onCreateDocument={(name, content, templateId) => {
        const id = repository.create(name, content.body, {
          sections: content.sections,
          templateId,
        });
        if (id) router.push(`/documents/${id}`);
      }}
    />
  );
}
