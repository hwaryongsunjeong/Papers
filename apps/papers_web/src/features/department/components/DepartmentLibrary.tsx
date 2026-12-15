'use client';
import { LibraryV2 } from '@/features/catalog/components/LibraryV2';
import { toast } from '@/store/toast-store';
import { useRouter, useSearchParams } from 'next/navigation';
import { StatusPanel } from '@/components/common/StatusPanel';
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
    repository.identity.role === 'ADMIN' ||
    repository.identity.department !== department
  )
    return (
      <StatusPanel
        restricted
        title="내 부서의 양식을 이용해 주세요"
        description="이 부서의 양식을 사용할 권한이 없어요. 소속 부서의 템플릿과 블록은 왼쪽 문서 메뉴에서 확인할 수 있어요."
      />
    );
  if (repository.authenticated)
    return (
      <LibraryV2
        key={kind}
        kind={kind === 'templates' ? 'template' : 'block'}
      />
    );
  return (
    <Library
      space={department}
      base={`/departments/${department}/documents`}
      kind={kind}
      initialQuery={params.get('template') ?? ''}
      onCreateDocument={async (name, content, templateId) => {
        try {
          const id = await repository.create(name, content.body, {
            sections: content.sections,
            templateId,
          });
          if (id) router.push(`/documents/${id}`);
        } catch (error) {
          toast.error(
            error instanceof Error ? error.message : '문서를 만들지 못했어요.',
          );
        }
      }}
    />
  );
}
