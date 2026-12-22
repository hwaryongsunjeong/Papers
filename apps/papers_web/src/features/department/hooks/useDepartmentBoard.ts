'use client';
import type { ImportDocumentRequest, UploadReport } from '@papers/schemas';
import { templateDocument } from '@/features/editor/utils/editorContent';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from '@/store/toast-store';
import { useDepartmentDocuments } from './useDepartmentDocuments';
import { canReadDocument } from '../utils/board';
import { stages, type Stage } from '../schemas/board';
import type { DepartmentKey } from '../utils/identity';
const tones = [
  'text-[#8178bd]',
  'text-[#c39540]',
  'text-[#418f7b]',
  'text-[#bd6d55]',
];
export function useDepartmentBoard(department: DepartmentKey) {
  const repository = useDepartmentDocuments();
  const router = useRouter();
  const allowed =
    repository.identity.role === 'ADMIN' ||
    repository.identity.department === department;
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [starredOnly, setStarredOnly] = useState(false);
  const [author, setAuthor] = useState('all');
  const [collapsed, setCollapsed] = useState<Stage[]>([]);
  const [sorted, setSorted] = useState<Stage[]>([]);
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (repository.ready && !allowed) {
      toast.error('접근 권한이 없어요.');
      router.replace('/');
    }
  }, [allowed, repository.ready, router]);
  const docs = repository.documents.filter(
    (doc) =>
      doc.department === department &&
      canReadDocument(repository.identity, doc),
  );
  const filtered = docs.filter(
    (doc) =>
      (!starredOnly || repository.starredIds.includes(doc.id)) &&
      (kind === 'all' || doc.kind === kind) &&
      (author === 'all' || doc.author === author) &&
      `${doc.title} ${doc.author}`
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
  );
  const toggle = (items: Stage[], stage: Stage) =>
    items.includes(stage)
      ? items.filter((item) => item !== stage)
      : [...items, stage];
  return {
    ...repository,
    allowed,
    query,
    setQuery,
    kind,
    setKind,
    starredOnly,
    setStarredOnly,
    author,
    setAuthor,
    creating,
    setCreating,
    reports: [...filtered].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    ),
    total: docs.length,
    found: filtered.length,
    authors: [...new Set(docs.map((d) => d.author))],
    resetFilters: () => {
      setQuery('');
      setKind('all');
      setStarredOnly(false);
      setAuthor('all');
    },
    columns: stages
      .map((stage) =>
        collapsed.includes(stage) ? '64px' : 'minmax(224px, 1fr)',
      )
      .join(' '),
    lanes: stages.map((status, index) => ({
      status,
      tone: tones[index],
      collapsed: collapsed.includes(status),
      sorted: sorted.includes(status),
      cards: filtered
        .filter((d) => d.status === status)
        .sort((a, b) =>
          sorted.includes(status)
            ? a.title.localeCompare(b.title, 'ko')
            : b.updatedAt.localeCompare(a.updatedAt),
        ),
    })),
    toggleCollapse: (stage: Stage) =>
      setCollapsed((items) => toggle(items, stage)),
    toggleSort: (stage: Stage) => setSorted((items) => toggle(items, stage)),
    createUploadReport: async (
      file: ImportDocumentRequest,
      report: UploadReport,
    ) => {
      const id = await repository.saveUploadReport(file, report);
      toast.success('보고서 초안을 저장했어요. 수정 후 검토를 요청하세요.');
      router.push('/documents/' + id);
    },
    importDocument: async (file: ImportDocumentRequest, text: string) => {
      const id = await repository.create(
        file.title.trim(),
        text,
        undefined,
        file,
      );
      if (!id)
        throw new Error(
          '문서를 저장할 수 없어요. 권한과 저장 공간을 확인해 주세요.',
        );
      toast.success('파일을 문서로 저장했어요.');
      router.push('/documents/' + id);
    },
    createDocument: async (
      title: string,
      body: string,
      templateId?: string,
    ) => {
      const id = await repository.create(
        title,
        body,
        templateId
          ? {
              sections: repository.authenticated
                ? undefined
                : templateDocument(templateId).sections,
              templateId,
            }
          : undefined,
      );
      if (id) {
        setCreating(false);
        toast.success('문서를 만들었어요.');
        router.push(`/documents/${id}`);
      }
    },
  };
}
