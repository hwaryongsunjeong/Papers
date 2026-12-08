import type { ProductData } from '@/features/workspace/model/ProductProvider';
import type { BoardDocument } from '@/features/documents/utils/documentCatalog';
import { documents } from '@/features/home/__fixtures__/sample';
import { boardReference } from '../__fixtures__/boardReference';

export type Move = { id: string; target: string };
export const lanes = [
  { status: '작성한 문서', tone: 'text-[var(--pb-draft-fg)]' },
  { status: '검토대기', tone: 'text-[var(--pb-review-fg)]' },
  { status: '확정', tone: 'text-[var(--pb-approved-fg)]' },
  { status: '반려', tone: 'text-[var(--pb-rejected-fg)]' },
] as const;
export const fullNames: Record<string, string> = {
  이: '이승열',
  정: '정하린',
  김: '김도윤',
  안: '안지호',
};
export type BoardFiltersValue = {
  query: string;
  priority: string;
  type: string;
  author: string;
  date: string;
};
export type BoardCardData = BoardDocument & {
  displayTitle: string;
  label: string;
  tone: string;
  summary: string;
  members: string[];
  note: string;
  next: string[];
  href: string;
};
export function nextDestinations(
  id: string,
  status: string,
  product: ProductData | null,
) {
  if (!product)
    return status === '작성한 문서' || status === '반려'
      ? ['검토대기']
      : status === '검토대기'
        ? ['확정', '반려']
        : [];
  const doc = product.space?.docs.find((d) => d.id === id);
  if (!doc) return [];
  const user = product.account.user?.id;
  if (doc.authorId === user && ['draft', 'rejected'].includes(doc.status))
    return ['검토대기'];
  if (
    doc.status === 'review' &&
    doc.reviewerId === user &&
    product.space?.role === 'leader'
  )
    return ['확정', '반려'];
  return [];
}
export function filterBoardDocuments(
  docs: BoardDocument[],
  status: string,
  filters: BoardFiltersValue,
  product: ProductData | null,
  today: number,
  sorted: boolean,
) {
  const { query, priority, type, author, date } = filters;
  return docs
    .filter((d) => {
      const ref = boardReference[d.id];
      const remote = product?.space?.docs.find((doc) => doc.id === d.id);
      const authorName =
        product?.members.find((m) => m.id === remote?.authorId)?.name ?? '';
      const names = product
        ? authorName
        : (ref?.members || ['이'])
            .map((name) => fullNames[name] || name)
            .join(' ');
      return (
        d.status === status &&
        (d.title + ' ' + names)
          .toLowerCase()
          .includes(query.trim().toLowerCase()) &&
        (priority === '전체' ||
          (d.priority || ref?.priority || '보통') === priority) &&
        (type === '전체' || (ref?.label || '문서') === type) &&
        (author === '전체' ||
          (product
            ? authorName === author
            : (ref?.members || ['이']).includes(author))) &&
        (product
          ? date === '전체' ||
            new Date(remote?.updatedAt ?? 0).getTime() >=
              today - (date === '이번 주' ? 6 * 86400000 : 0)
          : date !== '오늘' || !ref?.note.includes('어제'))
      );
    })
    .sort((a, b) => (sorted ? a.title.localeCompare(b.title) : 0));
}
export function boardCard(
  doc: BoardDocument,
  base: string,
  product: ProductData | null,
): BoardCardData {
  const ref = boardReference[doc.id];
  const seed = documents.find((row) => row[0] === doc.id);
  const remote = product?.space?.docs.find((d) => d.id === doc.id);
  const remoteNames = remote
    ? [remote.authorId, ...remote.referenceIds].map(
        (id) => product?.members.find((m) => m.id === id)?.name || '구성원',
      )
    : [];
  return {
    ...doc,
    displayTitle: doc.title.trim() || '제목 없음',
    priority: doc.priority || ref?.priority || '보통',
    label: ref?.label || seed?.[3] || '문서',
    tone: ref?.tone || 'daily',
    summary:
      ref?.summary ||
      doc.body?.split('\n').find((line) => line.trim()) ||
      '문서의 내용을 작성해 주세요.',
    reason:
      doc.reason ||
      '원인 분석 근거가 빠졌어요. 지난 점검 로그를 추가해 주세요.',
    members: product ? remoteNames : ref?.members || ['이'],
    note:
      ref?.note ||
      (doc.status === '검토대기' ? doc.reviewer || '검토 요청' : '저장됨'),
    next: nextDestinations(doc.id, doc.status, product),
    href:
      ref?.tone === 'reaction'
        ? base + '/reports/week4'
        : base +
          '/docs/' +
          encodeURIComponent(doc.id) +
          (doc.status === '작성한 문서' ? '/edit' : ''),
  };
}
